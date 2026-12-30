import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { Types, type Connection } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import { AuthGuard } from '../src/common/guards/auth.guard';
import { fetchAtcoderCatalog } from '../src/common/utils/atcoder-api';
import { AtcoderModule } from '../src/modules/atcoder/atcoder.module';

// The catalogue is made up: AtCoder Problems is never asked in a test.
jest.mock('../src/common/utils/atcoder-api');
jest.setTimeout(120_000);

describe('AtCoder problems a member says they solved', () => {
  let mongo: MongoMemoryReplSet;
  let app: INestApplication;
  let db: Connection;
  let user: { _id: Types.ObjectId; links?: { atcoder?: string } };
  const mona = { _id: new Types.ObjectId(), links: { atcoder: 'mona' } };
  const omar = { _id: new Types.ObjectId(), links: { atcoder: 'omar' } };
  const api = () => request(app.getHttpServer());
  const A = { contestId: 'abc479', index: 'A' };

  beforeAll(async () => {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          ignoreEnvVars: true,
          isGlobal: true,
          load: [
            () => ({
              NODE_ENV: 'test',
              JWT_SECRET: 'test-access-secret-at-least-32-characters',
              JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters',
            }),
          ],
        }),
        MongooseModule.forRoot(mongo.getUri('claims_test')),
        AtcoderModule,
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp: () => { getRequest: () => { user?: unknown } };
        }) => {
          context.switchToHttp().getRequest().user = user;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
    db = module.get(getConnectionToken());
    await db.model('AtcoderClaim').init();
  });
  beforeEach(async () => {
    user = mona;
    await db.model('AtcoderClaim').deleteMany({});
    jest.mocked(fetchAtcoderCatalog).mockResolvedValue({
      contests: new Map(),
      problems: new Map([
        ['abc479_a', { ...A, name: 'Odd Index Sum' }],
        ['abc300_h', { contestId: 'abc300', index: 'Ex', name: 'Fibonacci' }],
      ]),
    });
  });
  afterAll(async () => {
    await app?.close();
    await mongo?.stop();
  });

  it('keeps one, once, for that member alone', async () => {
    await api()
      .put('/atcoder/claims/abc479/A')
      .expect(200, { claims: [A] });
    await api()
      .put('/atcoder/claims/abc479/A')
      .expect(200, { claims: [A] });
    await api()
      .get('/atcoder/claims')
      .expect(200, { claims: [A] });

    user = omar;
    await api().get('/atcoder/claims').expect(200, { claims: [] });
    // taking back what is not yours changes nothing
    await api().delete('/atcoder/claims/abc479/A').expect(200, { claims: [] });
    user = mona;
    await api()
      .get('/atcoder/claims')
      .expect(200, { claims: [A] });
  });

  it('takes it back', async () => {
    await api().put('/atcoder/claims/abc479/A').expect(200);
    await api().put('/atcoder/claims/abc300/Ex').expect(200);
    await api()
      .delete('/atcoder/claims/abc479/A')
      .expect(200, { claims: [{ contestId: 'abc300', index: 'Ex' }] });
  });

  it('refuses a problem AtCoder does not have', async () => {
    await api().put('/atcoder/claims/abc479/Z').expect(404);
    await api().put('/atcoder/claims/nowhere/A').expect(404);
    expect(await db.model('AtcoderClaim').countDocuments()).toBe(0);
  });

  it('refuses a member with no AtCoder username: nothing could confirm it', async () => {
    user = { _id: new Types.ObjectId() };
    await api().put('/atcoder/claims/abc479/A').expect(400);
    expect(await db.model('AtcoderClaim').countDocuments()).toBe(0);
  });

  it('is removed by the database two days later', async () => {
    const indexes = await db.model('AtcoderClaim').collection.indexes();
    expect(indexes.find((i) => i.key.createdAt)?.expireAfterSeconds).toBe(
      172_800,
    );
    await api().put('/atcoder/claims/abc479/A').expect(200);
    const [stored] = await db.model('AtcoderClaim').find().lean();
    // without a date in it a record never expires
    expect((stored as unknown as { createdAt: Date }).createdAt).toBeInstanceOf(
      Date,
    );
  });
});
