import { Test } from '@nestjs/testing';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { Model } from 'mongoose';
import { AuditLogsModule } from '../src/modules/audit-logs/audit-logs.module';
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
});
