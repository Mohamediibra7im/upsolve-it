import { Test } from '@nestjs/testing';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { Model } from 'mongoose';
import { AuditLogsModule } from '../src/modules/audit-logs/audit-logs.module';
import { AuditLogsService } from '../src/modules/audit-logs/audit-logs.service';
import { AuditLog } from '../src/modules/audit-logs/schemas/audit-log.schema';

jest.setTimeout(120_000);

const YEAR_SECONDS = 365 * 24 * 60 * 60;

describe('audit log indexes', () => {
  let mongo: MongoMemoryServer;
  beforeAll(async () => void (mongo = await MongoMemoryServer.create()));
  afterAll(() => mongo.stop());

  /** The indexes after the API has started on this database. */
  const start = async (uri: string) => {
    const module = await Test.createTestingModule({
      imports: [MongooseModule.forRoot(uri), AuditLogsModule],
    }).compile();
    await module.init();
    const model = module.get<Model<AuditLog>>(getModelToken(AuditLog.name));
    const indexes = await model.collection.indexes();
    await module.close();
    return Object.fromEntries(
      indexes.map((index) => [index.name, index.expireAfterSeconds]),
    );
  };
  const wanted = {
    _id_: undefined,
    action_1: undefined,
    performedBy_1: undefined,
    performedByHandle_1: undefined,
    entity_1_action_1: undefined,
    'createdAt_-1': YEAR_SECONDS,
  };

  it('expires entries after a year on a new database', async () => {
    expect(await start(mongo.getUri('fresh'))).toEqual(wanted);
  });

  it('replaces the indexes production has, and keeps its entries', async () => {
    const uri = mongo.getUri('existing');
    const client = await MongoClient.connect(uri);
    const logs = client.db().collection('audit_logs');
    await logs.insertOne({ action: 'LOGIN', createdAt: new Date() });
    for (const key of [
      { action: 1 },
      { entity: 1 },
      { performedBy: 1 },
      { performedByHandle: 1 },
      { createdAt: 1 },
      { entity: 1, action: 1 },
      { createdAt: -1 },
    ] as Record<string, 1 | -1>[])
      await logs.createIndex(key);

    expect(await start(uri)).toEqual(wanted);
    expect(await start(uri)).toEqual(wanted); // a second start changes nothing
    expect(await logs.countDocuments()).toBe(1);
    await client.close();
  });

  it('deletes what is older than the time an admin chose, also after a restart', async () => {
    const uri = mongo.getUri('chosen');
    const module = await Test.createTestingModule({
      imports: [MongooseModule.forRoot(uri), AuditLogsModule],
    }).compile();
    await module.init();
    const service = module.get(AuditLogsService);
    const client = await MongoClient.connect(uri);
    const logs = client.db().collection('audit_logs');
    const daysAgo = (days: number) => ({
      action: 'LOGIN',
      createdAt: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
    });
    await logs.insertMany([1, 20, 40, 100].map(daysAgo));
    expect(await service.keepTime()).toEqual({
      days: 365,
      options: [
        { days: 7, older: 3 },
        { days: 30, older: 2 },
        { days: 90, older: 1 },
        { days: 180, older: 0 },
        { days: 365, older: 0 },
      ],
    });

    await service.setKeepTime(30);
    expect((await service.keepTime()).days).toBe(30);
    await module.close();
    // the next start keeps the choice instead of going back to a year
    expect(await start(uri)).toEqual({
      ...wanted,
      'createdAt_-1': 30 * 24 * 60 * 60,
    });

    // the database looks once a minute; a second is enough for a test
    await client
      .db('admin')
      .command({ setParameter: 1, ttlMonitorSleepSecs: 1 });
    for (let i = 0; i < 700 && (await logs.countDocuments()) > 2; i++)
      await new Promise((r) => setTimeout(r, 100));
    expect(await logs.countDocuments()).toBe(2);
    await client.close();
  });
});
