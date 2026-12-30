import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import type { UserDocument } from '../auth/schemas/user.schema';
import { PresenceService } from '../presence/presence.service';
import type { FeedbackDto } from './feedback.dto';
import { Feedback, type FeedbackDocument } from './feedback.schema';

@Injectable()
export class FeedbackService {
  constructor(
    @InjectModel(Feedback.name)
    private readonly model: Model<FeedbackDocument>,
    private readonly presence: PresenceService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async add(dto: FeedbackDto, user: UserDocument | null) {
    await this.model.create({
      kind: dto.kind,
      message: dto.message,
      page: dto.page ?? '',
      user: user?._id ?? null,
      // a member is answered on the site
      email: user ? null : (dto.email ?? null),
    });
    return { message: 'Thank you. We read every message.' };
  }

  async list(done: boolean, limit: number, offset: number) {
    const [messages, open, closed] = await Promise.all([
      this.model
        .find({ done })
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .populate(
          'user',
          'username codeforcesHandle avatar glyphAvatar rating email',
        )
        .lean(),
      this.model.countDocuments({ done: false }),
      this.model.countDocuments({ done: true }),
    ]);
    return { messages, open, closed, limit, offset };
  }

  /** How many wait for an answer, and the oldest of them. */
  async waiting() {
    const [count, oldest] = await Promise.all([
      this.model.countDocuments({ done: false }),
      this.model
        .findOne({ done: false })
        .sort({ createdAt: 1 })
        .select('message createdAt')
        .lean(),
    ]);
    return { count, since: oldest?.createdAt ?? null };
  }

  async setDone(id: Types.ObjectId, done: boolean) {
    const { matchedCount } = await this.model.updateOne(
      { _id: id },
      { $set: { done } },
    );
    if (!matchedCount) throw new NotFoundException('Message not found');
    return { done };
  }

  /**
   * Answers a member. The first answer tells them and closes the message;
   * sending again corrects the text and tells nobody.
   */
  async reply(id: Types.ObjectId, reply: string, admin: UserDocument) {
    const member = { _id: id, user: { $ne: null } };
    const first = await this.model.findOneAndUpdate(
      { ...member, reply: null },
      { $set: { reply, repliedAt: new Date(), done: true } },
    );
    const message =
      first ?? (await this.model.findOneAndUpdate(member, { $set: { reply } }));
    if (!message) {
      if (await this.model.exists({ _id: id }))
        throw new BadRequestException(
          'A visitor has no account to read a reply in.',
        );
      throw new NotFoundException('Message not found');
    }
    if (first)
      this.presence.send([String(message.user)], {
        type: 'reply',
        id: String(id),
      });
    await this.auditLogs.logAction(
      first ? 'ANSWER_FEEDBACK' : 'EDIT_FEEDBACK_REPLY',
      'Feedback',
      admin._id,
      admin.username ?? admin.codeforcesHandle ?? 'admin',
      {},
      id,
    );
    return { first: !!first };
  }

  /** ponytail: the last 20 are all a bell shows; page them if anyone has more. */
  async replies(user: Types.ObjectId) {
    const replies = await this.model
      .find({ user, repliedAt: { $ne: null } })
      .sort({ repliedAt: -1 })
      .limit(20)
      .select('kind message createdAt reply repliedAt seenAt')
      .lean();
    return { replies };
  }

  /** Keeps the first time it was opened. */
  async read(id: Types.ObjectId, user: Types.ObjectId) {
    await this.model.updateOne(
      { _id: id, user, repliedAt: { $ne: null }, seenAt: null },
      { $set: { seenAt: new Date() } },
    );
    return { read: true };
  }

  async remove(id: Types.ObjectId) {
    const { deletedCount } = await this.model.deleteOne({ _id: id });
    if (!deletedCount) throw new NotFoundException('Message not found');
    return { message: 'Message deleted' };
  }
}
