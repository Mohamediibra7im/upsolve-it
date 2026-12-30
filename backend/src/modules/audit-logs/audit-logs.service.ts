import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type QueryFilter } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';
import { escapeRegex } from '../friends/utils/escape-regex';

export interface AuditLogFilters {
  action?: string;
  entity?: string;
  performedBy?: string;
  performedByHandle?: string;
  /** Inclusive range on when it happened. */
  from?: Date;
  to?: Date;
}

const DAY_SECONDS = 24 * 60 * 60;
/** The database deletes an entry once it is older than this index says. */
const EXPIRY_INDEX = 'createdAt_-1';
/** How many days an admin may keep entries. The privacy page promises that
 *  none is older than a year: the last one is the most, and the default. */
export const KEEP_DAYS = [7, 30, 90, 180, 365] as const;
const DEFAULT_KEEP_DAYS = 365;

@Injectable()
export class AuditLogsService implements OnModuleInit {
  private readonly logger = new Logger(AuditLogsService.name);

  constructor(
    @InjectModel(AuditLog.name)
    private readonly auditLogModel: Model<AuditLogDocument>,
  ) {}

  /**
   * Replaces the indexes older versions made: `createdAt` did not delete old
   * entries, and two others repeated it and the one on `entity` and `action`.
   * A time an admin has chosen is left as it is.
   */
  async onModuleInit() {
    const { collection } = this.auditLogModel;
    try {
      await this.auditLogModel.init().catch(() => undefined);
      const indexes = await collection.indexes();
      const old = indexes.filter(
        ({ name, expireAfterSeconds }) =>
          name === 'entity_1' ||
          name === 'createdAt_1' ||
          (name === EXPIRY_INDEX && expireAfterSeconds === undefined),
      );
      for (const { name } of old) await collection.dropIndex(name!);
      if (!indexes.some((i) => i.name === EXPIRY_INDEX && !old.includes(i)))
        await this.createExpiry(DEFAULT_KEEP_DAYS);
    } catch (err) {
      this.logger.error('Could not update the audit log indexes', err);
    }
  }

  async logAction(
    action: string,
    entity: string,
    performedBy: Types.ObjectId | string,
    performedByHandle: string,
    details: Record<string, any> = {},
    entityId?: Types.ObjectId | string,
  ) {
    try {
      const log = new this.auditLogModel({
        action,
        entity,
        entityId: entityId ? new Types.ObjectId(entityId) : undefined,
        performedBy: new Types.ObjectId(performedBy),
        performedByHandle,
        details,
      });
      return await log.save();
    } catch (error) {
      this.logger.error('Failed to save audit log:', error);
      // We don't throw here to prevent breaking the main action if logging fails
    }
  }

  async logActions(
    entries: Array<{
      action: string;
      entity: string;
      performedBy: Types.ObjectId | string;
      performedByHandle: string;
      details?: Record<string, any>;
      entityId?: Types.ObjectId | string;
    }>,
  ) {
    if (!entries.length) return;
    try {
      await this.auditLogModel.insertMany(
        entries.map((e) => ({
          action: e.action,
          entity: e.entity,
          entityId: e.entityId ? new Types.ObjectId(e.entityId) : undefined,
          performedBy: new Types.ObjectId(e.performedBy),
          performedByHandle: e.performedByHandle,
          details: e.details ?? {},
        })),
        { ordered: false },
      );
    } catch (error) {
      this.logger.error('Failed to save audit logs (bulk):', error);
    }
  }

  /** The newest time each user did `action`, by user id. */
  async lastByUser(action: string) {
    const rows = await this.auditLogModel.aggregate<{
      _id: Types.ObjectId;
      at: Date;
    }>([
      { $match: { action } },
      { $group: { _id: '$performedBy', at: { $max: '$createdAt' } } },
    ]);
    return new Map(rows.map((r) => [String(r._id), r.at]));
  }

  /** What one account did and what was done to it, newest first. */
  async aboutUser(userId: Types.ObjectId, limit = 30) {
    return this.auditLogModel
      .find({
        $or: [{ performedBy: userId }, { entity: 'User', entityId: userId }],
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('action performedBy performedByHandle details createdAt')
      .lean();
  }

  /** How long entries are kept, and how many each choice would delete now.
   *  The index holds the setting, so the two can never disagree. */
  async keepTime(nowMs = Date.now()) {
    const { collection } = this.auditLogModel;
    const [indexes, ...older] = await Promise.all([
      collection.indexes(),
      ...KEEP_DAYS.map((days) =>
        this.auditLogModel.countDocuments({
          createdAt: { $lt: new Date(nowMs - days * DAY_SECONDS * 1000) },
        }),
      ),
    ]);
    const seconds = indexes.find(
      ({ name }) => name === EXPIRY_INDEX,
    )?.expireAfterSeconds;
    return {
      // null: the index could not be made, so nothing is deleted
      days: seconds ? Math.round(seconds / DAY_SECONDS) : null,
      options: KEEP_DAYS.map((days, i) => ({ days, older: older[i] })),
    };
  }

  /** The database deletes what is older by itself, within a minute or two.
   *  Made again instead of changed: `collMod` needs more rights than a
   *  database user who may read and write has. */
  async setKeepTime(days: number) {
    const { collection } = this.auditLogModel;
    if (await collection.indexExists(EXPIRY_INDEX))
      await collection.dropIndex(EXPIRY_INDEX);
    await this.createExpiry(days);
  }

  private createExpiry(days: number) {
    return this.auditLogModel.collection.createIndex(
      { createdAt: -1 },
      { expireAfterSeconds: days * DAY_SECONDS },
    );
  }

  async listLogs(limit = 100, offset = 0, filters: AuditLogFilters = {}) {
    const query: QueryFilter<AuditLogDocument> = {};

    if (filters.action) query.action = filters.action;
    if (filters.entity) query.entity = filters.entity;
    if (filters.performedBy)
      query.performedBy = new Types.ObjectId(filters.performedBy);
    if (filters.from || filters.to)
      query.createdAt = {
        ...(filters.from && { $gte: filters.from }),
        ...(filters.to && { $lte: filters.to }),
      };
    if (filters.performedByHandle) {
      query.performedByHandle = {
        $regex: escapeRegex(filters.performedByHandle),
        $options: 'i',
      };
    }

    const [logs, total] = await Promise.all([
      this.auditLogModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .populate('performedBy', 'username codeforcesHandle avatar glyphAvatar')
        .lean()
        .exec(),
      this.auditLogModel.countDocuments(query),
    ]);

    return {
      logs,
      total,
      limit,
      offset,
    };
  }
}
