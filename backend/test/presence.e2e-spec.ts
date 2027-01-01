import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import type { AddressInfo } from 'node:net';
import { PassThrough } from 'node:stream';
import { WebSocket } from 'ws';
import { AdminService } from '../src/modules/admin/admin.service';
import { FriendsModule } from '../src/modules/friends/friends.module';
import { FriendsService } from '../src/modules/friends/friends.service';
import {
  PresenceService,
  SOCKETS_PER_ACCOUNT,
} from '../src/modules/presence/presence.service';

jest.setTimeout(120_000);

const ORIGIN = 'http://localhost:3000';

describe('presence socket', () => {
  let mongo: MongoMemoryReplSet;
  let app: INestApplication;
  let db: Connection;
  let url: string;
  const open: WebSocket[] = [];

  const user = async (codeforcesHandle: string, role = 'user') => {
    const doc = await db
      .model('User')
      .create({ codeforcesHandle, password: 'x', avatar: 'a', role });
    const id = String(doc._id);
    const token = await app
      .get(JwtService)
      .signAsync({ userId: id, type: 'access', authVersion: 0 });
    return { id, cookie: `theme=dark; accessToken=${token}` };
  };
  const befriend = (a: string, b: string) =>
    db
      .model('Friendship')
      .create(
        a < b
          ? { userLower: a, userHigher: b }
          : { userLower: b, userHigher: a },
      );

  /** Resolves with the socket and everything it is sent, or the refusal's status. */
  const connect = (headers: Record<string, string>) =>
    new Promise<{ ws?: WebSocket; status?: number; got: any[] }>((resolve) => {
      const ws = new WebSocket(url, { headers });
      const got: any[] = [];
      open.push(ws);
      ws.on('message', (m) => got.push(JSON.parse(String(m))));
      ws.on('open', () => resolve({ ws, got }));
      ws.on('unexpected-response', (_req, res) =>
        resolve({ status: res.statusCode, got }),
      );
      ws.on('error', () => undefined);
    });
  const until = async (check: () => boolean) => {
    for (let i = 0; i < 100 && !check(); i++)
      await new Promise((r) => setTimeout(r, 20));
    expect(check()).toBe(true);
  };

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
        MongooseModule.forRoot(mongo.getUri('presence_test')),
        FriendsModule,
      ],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0);
    db = app.get(getConnectionToken());
    app.get(PresenceService).graceMs = 30;
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `ws://localhost:${port}/api/presence`;
  });
  afterAll(async () => {
    for (const ws of open) ws.terminate();
    await app?.close();
    await mongo?.stop();
  });

  it('survives a connection that is reset during the handshake', () => {
    const socket = new PassThrough();
    app
      .getHttpServer()
      .emit('upgrade', { url: '/api/presence', headers: {} }, socket, null);
    // an 'error' nobody listens for would end the process
    socket.emit('error', new Error('read ECONNRESET'));
    expect(socket.destroyed).toBe(true);
  });

  it('refuses a stranger, a foreign page and a locked account', async () => {
    const me = await user('refused');
    expect((await connect({ origin: ORIGIN })).status).toBe(401);
    expect(
      (await connect({ origin: 'https://evil.example', cookie: me.cookie }))
        .status,
    ).toBe(403);
    expect((await connect({ cookie: me.cookie })).status).toBe(403);
    await db.model('User').updateOne({ _id: me.id }, { locked: true });
    expect((await connect({ origin: ORIGIN, cookie: me.cookie })).status).toBe(
      401,
    );
  });

  it('tells friends and admins, and nobody else, when someone comes and goes', async () => {
    const [me, friend, stranger, admin] = await Promise.all([
      user('me'),
      user('friend'),
      user('stranger'),
      user('boss', 'admin'),
    ]);
    await befriend(me.id, friend.id);
    const friendSees = await connect({ origin: ORIGIN, cookie: friend.cookie });
    const strangerSees = await connect({
      origin: ORIGIN,
      cookie: stranger.cookie,
    });
    const adminSees = await connect({ origin: ORIGIN, cookie: admin.cookie });
    const about = (s: { got: any[] }) =>
      s.got.filter((e) => e.userId === me.id);

    // two tabs: one arrival
    const tab1 = await connect({ origin: ORIGIN, cookie: me.cookie });
    const tab2 = await connect({ origin: ORIGIN, cookie: me.cookie });
    await until(() => about(friendSees).length === 1);
    await until(() => about(adminSees).length === 1);
    expect(about(friendSees)[0]).toMatchObject({ online: true });

    const listed = async () =>
      (await app.get(FriendsService).listFriends(friend.id)).friends[0];
    expect(await listed()).toMatchObject({ _id: me.id, online: true });
    const all = await app.get(AdminService).listUsers();
    expect(all.users.find((u) => String(u._id) === me.id)?.online).toBe(true);

    // closing one tab is not leaving; closing the last one is
    tab1.ws!.close();
    await new Promise((r) => setTimeout(r, 150));
    expect(about(friendSees)).toHaveLength(1);
    tab2.ws!.close();
    await until(() => about(friendSees).length === 2);
    await until(() => about(adminSees).length === 2);
    expect(about(friendSees)[1]).toMatchObject({ online: false });
    const after = await listed();
    expect(after.online).toBe(false);
    expect(after.lastSeenAt).toBeInstanceOf(Date);

    expect(about(strangerSees)).toHaveLength(0);
  });

  it('stops one account from opening sockets without end', async () => {
    const [me, other] = await Promise.all([user('hoarder'), user('other')]);
    const headers = { origin: ORIGIN, cookie: me.cookie };
    const tabs = await Promise.all(
      Array.from({ length: SOCKETS_PER_ACCOUNT + 5 }, () => connect(headers)),
    );
    expect(tabs.filter((t) => t.ws)).toHaveLength(SOCKETS_PER_ACCOUNT);
    expect(tabs.filter((t) => t.status === 429)).toHaveLength(5);
    expect(
      (await connect({ origin: ORIGIN, cookie: other.cookie })).ws,
    ).toBeDefined();
    // closing a tab makes room again
    tabs.find((t) => t.ws)!.ws!.close();
    await new Promise((r) => setTimeout(r, 100));
    expect((await connect(headers)).ws).toBeDefined();
  });

  it('drops the sockets of an account that is signed out', async () => {
    const me = await user('kicked');
    const { ws } = await connect({ origin: ORIGIN, cookie: me.cookie });
    const closed = new Promise<number>((r) => ws!.on('close', r));
    app.get(PresenceService).kick(me.id);
    expect(await closed).toBe(4401);
  });
});
