import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AddFriendDto } from '../src/modules/friends/dto/add-friend.dto';
import { FriendsController } from '../src/modules/friends/friends.controller';
import { FriendsModule } from '../src/modules/friends/friends.module';
import { FriendsService } from '../src/modules/friends/friends.service';
import { toUtcDayKey } from '../src/modules/trainings/utils/date-key';

jest.setTimeout(120_000);

describe("friends' upsolve numbers", () => {
  let mongo: MongoMemoryReplSet;
  let db: Connection;
  let friends: FriendsService;
  let controller: FriendsController;
  const DAY = 86_400_000;

  const user = async (codeforcesHandle: string) =>
    String(
      (
        await db.model('User').create({
          codeforcesHandle,
          isVerified: true,
          password: 'x',
          avatar: 'a',
        })
      )._id,
    );
  const owes = (
    userId: string,
    contestId: number,
    index: string,
    extra: Record<string, unknown> = {},
  ) =>
    db.model('UpsolvedProblem').create({
      user: userId,
      contestId,
      index,
      name: `P${contestId}${index}`,
      rating: 1400,
      tags: [],
      url: 'u',
      note: 'a private note',
      ...extra,
    });
  const befriend = (a: string, b: string) =>
    db
      .model('Friendship')
      .create(
        a < b
          ? { userLower: a, userHigher: b }
          : { userLower: b, userHigher: a },
      );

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
        MongooseModule.forRoot(mongo.getUri('friends_test')),
        FriendsModule,
      ],
    }).compile();
    db = module.get(getConnectionToken());
    friends = module.get(FriendsService);
    controller = module.get(FriendsController);
  });
  afterAll(async () => {
    await db?.close();
    await mongo?.stop();
  });

  it('shows waiting, oldest and streak for friends, and shared problems to friends only', async () => {
    const [me, noor, ziad, stranger] = await Promise.all(
      ['me', 'noor_k', 'ziad_hx', 'stranger'].map(user),
    );
    await befriend(me, noor);
    await befriend(me, ziad);
    const old = new Date(Date.now() - 12 * DAY);
    await owes(me, 1986, 'D');
    await owes(me, 1996, 'E');
    await owes(me, 2000, 'A', { solvedTime: 5 });
    await owes(noor, 1986, 'D', { createdAt: old });
    await owes(noor, 1996, 'E', { solvedTime: 5 }); // noor solved it: not shared
    await owes(noor, 2008, 'F');
    await owes(stranger, 1986, 'D');
    await db.model('UserStats').create([
      {
        user: noor,
        upsolveStreak: 9,
        lastUpsolveActivityDate: toUtcDayKey(Date.now()),
      },
      // a streak that ended days ago counts as none
      {
        user: ziad,
        upsolveStreak: 4,
        lastUpsolveActivityDate: toUtcDayKey(Date.now() - 5 * DAY),
      },
    ]);

    const { friends: list, me: mine } = await friends.listFriends(me);
    const byHandle = Object.fromEntries(
      list.map((f: any) => [f.codeforcesHandle, f.upsolve]),
    );
    expect(mine).toMatchObject({ waiting: 2, streak: 0 });
    expect(byHandle.noor_k).toEqual({ waiting: 2, oldestAt: old, streak: 9 });
    // nothing waiting reads as nothing, not as an error
    expect(byHandle.ziad_hx).toEqual({ waiting: 0, oldestAt: null, streak: 0 });
    expect(JSON.stringify(list)).not.toContain('private note');
    expect(Object.keys(byHandle)).not.toContain('stranger');

    const shared = await friends.sharedUpsolves(me, noor);
    expect(shared.problems).toEqual([
      expect.objectContaining({ contestId: 1986, index: 'D', name: 'P1986D' }),
    ]);
    expect(JSON.stringify(shared)).not.toContain('private note');
    expect((await friends.sharedUpsolves(me, ziad)).problems).toEqual([]);

    for (const notAFriend of [stranger, 'not-an-id'])
      await expect(friends.sharedUpsolves(me, notAFriend)).rejects.toThrow(
        'only see shared problems with friends',
      );
  });

  describe('adding a friend by name', () => {
    const account = (fields: Record<string, unknown>) =>
      db.model('User').create({ password: 'x', ...fields });
    /** Goes through the body's rules and the route, as a request does. */
    const add = async (from: any, body: Record<string, unknown>) => {
      const dto = plainToInstance(AddFriendDto, body);
      expect(
        await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
      ).toEqual([]);
      return (await controller.sendRequest(from, dto)) as {
        message: string;
        to?: { _id: string; name: string };
      };
    };

    it('reaches an account with no Codeforces handle by its username, in any case', async () => {
      const [sender, atcoderOnly] = await Promise.all([
        account({ username: 'sender_one' }),
        account({
          username: 'Kenkoo_san',
          atcoderVerified: true,
          links: { atcoder: 'kenkoo' },
        }),
      ]);

      const res = await add(sender, { name: 'kenkoo_SAN' });
      expect(res).toMatchObject({
        message: 'Friend request sent',
        to: { _id: String(atcoderOnly._id), name: 'Kenkoo_san' },
      });

      const { outgoing } = await friends.listRequests(String(sender._id));
      expect(outgoing).toEqual([
        expect.objectContaining({
          to: expect.objectContaining({ name: 'Kenkoo_san' }),
        }),
      ]);
    });

    it('still takes a Codeforces handle, in the old field too, and before a username', async () => {
      const [sender, byHandle] = await Promise.all([
        account({ username: 'sender_two' }),
        account({
          username: 'quiet_name',
          codeforcesHandle: 'Red.Coder',
          isVerified: true,
        }),
        // someone else's username is the same as that handle
        account({
          username: 'red.coder',
          atcoderVerified: true,
          links: { atcoder: 'other_one' },
        }),
      ]);
      const to = { _id: String(byHandle._id), name: 'Red.Coder' };
      expect(
        await add(sender, { codeforcesHandle: 'red.coder' }),
      ).toMatchObject({ to });
      expect(await add(sender, { name: 'RED.CODER' })).toMatchObject({
        message: 'Friend request already sent',
        to,
      });
    });

    it('looks a name up by its index, not by reading every account', async () => {
      const me = await user('index_reader');
      await db.model('User').init();
      await db.model('User').collection.insertMany(
        Array.from({ length: 200 }, (_, i) => ({
          username: `crowd_${i}`,
          codeforcesHandle: `crowd_cf_${i}`,
          isVerified: true,
        })),
      );
      await db.db!.command({ profile: 2 });
      await friends.sendRequest(me, 'CROWD_cf_7');
      await friends.sendRequest(me, 'CROWD_8');
      await db.db!.command({ profile: 0 });

      const lookups = await db
        .db!.collection('system.profile')
        .find({ 'command.find': 'users' })
        .toArray();
      expect(lookups.length).toBeGreaterThanOrEqual(3);
      for (const lookup of lookups)
        expect(lookup.docsExamined).toBeLessThanOrEqual(1);
    });

    it('answers a name that proved no handle the same way as an unused one', async () => {
      const sender = await account({ username: 'sender_three' });
      await account({ username: 'unproven', codeforcesHandle: 'tourist' });
      const refusal = (name: string) =>
        add(sender, { name }).then(
          () => 'found',
          (err: Error) => err.message,
        );
      const unused = await refusal('nobody_at_all');
      expect(unused).toMatch(/nobody with that username or handle/i);
      expect(await refusal('unproven')).toBe(unused);
      expect(await refusal('tourist')).toBe(unused);
    });

    it('refuses a body with no name in it', async () => {
      for (const body of [{}, { name: '' }, { codeforcesHandle: 7 }])
        expect(
          await validate(plainToInstance(AddFriendDto, body)),
        ).not.toHaveLength(0);
    });
  });
});
