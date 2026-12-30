import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
import { AuthService } from '../src/modules/auth/auth.service';
import {
  User,
  UserSchema,
  type UserDocument,
} from '../src/modules/auth/schemas/user.schema';
import {
  RefreshToken,
  RefreshTokenSchema,
} from '../src/modules/auth/schemas/refresh-token.schema';
import {
  PasswordResetChallenge,
  PasswordResetChallengeSchema,
} from '../src/modules/auth/schemas/password-reset-challenge.schema';
import { AuditLogsService } from '../src/modules/audit-logs/audit-logs.service';
import { TransactionsService } from '../src/common/database/transactions.module';
import { provenCodeforces } from '../src/common/utils/proven-codeforces';

jest.setTimeout(120_000);

const PASSWORD = 'Right-pass-1!';

/** What each judge profile says where the code goes. */
const firstNames: Record<string, string> = {};
const affiliations: Record<string, string> = {};
jest.mock('../src/common/utils/read-page', () => ({
  readPage: jest.fn((url: string) => {
    const handle = /users\/([^?]+)/.exec(url)![1];
    return Promise.resolve(
      `<a href="/users/${handle}" class="username"><span>${handle}</span></a>
       <tr><th>Affiliation</th><td>${affiliations[handle] ?? ''}</td></tr>`,
    );
  }),
}));

/** A proven handle stays the account's until the one replacing it is proven. */
describe('changing and removing a proven handle', () => {
  let mongo: MongoMemoryServer;
  let auth: AuthService;
  let users: Model<UserDocument>;
  let challenges: Model<unknown>;
  let close: () => Promise<void>;
  /** Runs while Codeforces is being asked, as another request would. */
  let meanwhile: (() => Promise<unknown>) | null = null;
  const logAction = jest.fn();

  let n = 0;
  const make = async (fields: Partial<User> & Record<string, unknown>) => {
    n += 1;
    const user = await users.create({
      username: `member_${n}`,
      email: `member_${n}@example.com`,
      emailVerified: true,
      password: await bcrypt.hash(PASSWORD, 4),
      ...fields,
    });
    return String(user._id);
  };
  const get = async (id: string) => (await users.findById(id))!;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    global.fetch = jest.fn(async (url: string) => {
      const handle = decodeURIComponent(url.split('handles=')[1]);
      await meanwhile?.();
      return {
        json: () =>
          Promise.resolve({
            status: 'OK',
            result: [
              {
                handle,
                firstName: firstNames[handle],
                rating: 2100,
                rank: 'master',
                maxRating: 2200,
                maxRank: 'master',
                avatar: `https://userpic.codeforces.org/${handle}.jpg`,
              },
            ],
          }),
      };
    }) as unknown as typeof fetch;
    const module = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongo.getUri()),
        MongooseModule.forFeature([
          { name: User.name, schema: UserSchema },
          { name: RefreshToken.name, schema: RefreshTokenSchema },
          {
            name: PasswordResetChallenge.name,
            schema: PasswordResetChallengeSchema,
          },
        ]),
      ],
      providers: [
        AuthService,
        {
          provide: JwtService,
          useValue: new JwtService({
            secret: 'test-access-secret-at-least-32-characters',
          }),
        },
        { provide: AuditLogsService, useValue: { logAction } },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'JWT_REFRESH_SECRET'
                ? 'test-refresh-secret-at-least-32-characters'
                : undefined,
          },
        },
        {
          provide: TransactionsService,
          useValue: { run: (work: () => Promise<unknown>) => work() },
        },
      ],
    }).compile();
    close = () => module.close();
    auth = module.get(AuthService);
    users = module.get(getModelToken(User.name));
    challenges = module.get(getModelToken(PasswordResetChallenge.name));
    await users.init();
  });

  beforeEach(() => {
    meanwhile = null;
    logAction.mockClear();
  });

  afterAll(async () => {
    await close();
    await mongo.stop();
  });

  it('keeps the old Codeforces handle until the new one is proven, then frees it', async () => {
    const id = await make({
      codeforcesHandle: 'cf_old',
      isVerified: true,
      rating: 1200,
    });
    const started = await auth.connectCodeforces(
      await get(id),
      'cf_new',
      PASSWORD,
    );
    expect(started.user).toMatchObject({
      codeforcesHandle: 'cf_old',
      isVerified: true,
      rating: 1200,
      pendingCodeforces: 'cf_new',
    });

    const { code } = await auth.generateVerificationCode(id);
    // the old profile holding the code proves nothing about the new one
    firstNames.cf_old = code;
    await expect(auth.verifyCodeforcesProfile(id)).rejects.toThrow(
      'Verification code not found',
    );
    expect(await get(id)).toMatchObject({
      codeforcesHandle: 'cf_old',
      isVerified: true,
    });

    await challenges.collection.insertOne({ userId: (await get(id))._id });
    firstNames.cf_new = code;
    const done = await auth.verifyCodeforcesProfile(id);
    expect(done.user).toMatchObject({
      codeforcesHandle: 'cf_new',
      isVerified: true,
      rating: 2100,
      pendingCodeforces: null,
    });
    expect(await challenges.countDocuments({ userId: id })).toBe(0);
    expect(logAction).toHaveBeenCalledWith(
      'HANDLE_CHANGED',
      'User',
      expect.anything(),
      expect.any(String),
      { judge: 'Codeforces', from: 'cf_old', to: 'cf_new' },
      expect.anything(),
    );

    const next = await make({ codeforcesHandle: 'cf_old' });
    firstNames.cf_old = (await auth.generateVerificationCode(next)).code;
    const freed = await auth.verifyCodeforcesProfile(next);
    expect(freed.user.isVerified).toBe(true);
  });

  it('asks a member for the password before touching Codeforces', async () => {
    const id = await make({ codeforcesHandle: 'cf_guard', isVerified: true });
    await expect(
      auth.connectCodeforces(await get(id), 'cf_thief'),
    ).rejects.toThrow('Type your password');
    await expect(
      auth.connectCodeforces(await get(id), 'cf_thief', 'Wrong-pass-1!'),
    ).rejects.toThrow('That password is not right.');
    expect((await get(id)).pendingCodeforces).toBeNull();

    // it would be a new way to reset the password here too
    const atcoder = await make({
      links: { atcoder: 'ac_guard' },
      atcoderVerified: true,
    });
    await expect(
      auth.connectCodeforces(await get(atcoder), 'cf_thief'),
    ).rejects.toThrow('Type your password');
  });

  it('keeps the old AtCoder handle until the new one is proven', async () => {
    const id = await make({
      links: { atcoder: 'ac_old' },
      atcoderVerified: true,
    });
    const started = await auth.connectAtcoder(await get(id), 'ac_new');
    expect(started.user).toMatchObject({
      links: expect.objectContaining({ atcoder: 'ac_old' }),
      atcoderVerified: true,
      pendingAtcoder: 'ac_new',
    });
    affiliations.ac_new = (await auth.generateVerificationCode(id)).code;
    const done = await auth.verifyAtcoderProfile(id);
    expect(done.user).toMatchObject({
      links: expect.objectContaining({ atcoder: 'ac_new' }),
      atcoderVerified: true,
      pendingAtcoder: null,
    });
  });

  it('drops a cancelled change', async () => {
    const id = await make({
      links: { atcoder: 'ac_stay' },
      atcoderVerified: true,
    });
    await auth.connectAtcoder(await get(id), 'ac_never');
    const { user } = await auth.cancelHandleChange(await get(id), 'atcoder');
    expect(user).toMatchObject({
      links: expect.objectContaining({ atcoder: 'ac_stay' }),
      atcoderVerified: true,
      pendingAtcoder: null,
    });
  });

  it('refuses the same handle, and one proven by somebody else', async () => {
    await make({ links: { atcoder: 'ac_taken' }, atcoderVerified: true });
    await make({ codeforcesHandle: 'cf_taken', isVerified: true });
    const id = await make({
      codeforcesHandle: 'cf_mine',
      isVerified: true,
      links: { atcoder: 'ac_mine' },
      atcoderVerified: true,
    });
    const me = await get(id);
    await expect(auth.connectAtcoder(me, 'AC_MINE')).rejects.toThrow('already');
    await expect(auth.connectAtcoder(me, 'AC_TAKEN')).rejects.toThrow(
      'another account',
    );
    await expect(
      auth.connectCodeforces(me, 'CF_MINE', PASSWORD),
    ).rejects.toThrow('already');
    await expect(
      auth.connectCodeforces(me, 'CF_TAKEN', PASSWORD),
    ).rejects.toThrow('another account');
  });

  it('never proves a handle swapped in while the first was being checked', async () => {
    const id = await make({ codeforcesHandle: 'cf_real' });
    firstNames.cf_real = (await auth.generateVerificationCode(id)).code;
    meanwhile = () =>
      users.updateOne({ _id: id }, { codeforcesHandle: 'cf_famous' });
    await expect(auth.verifyCodeforcesProfile(id)).rejects.toThrow(
      'Your handle changed',
    );
    expect(await get(id)).toMatchObject({
      codeforcesHandle: 'cf_famous',
      isVerified: false,
    });
  });

  it('removes one of two proven handles, never the last', async () => {
    const id = await make({
      codeforcesHandle: 'cf_two',
      isVerified: true,
      rating: 1900,
      links: { atcoder: 'ac_two' },
      atcoderVerified: true,
    });
    await expect(
      auth.removeHandle(await get(id), 'codeforces'),
    ).rejects.toThrow('Type your password');
    const { user } = await auth.removeHandle(
      await get(id),
      'codeforces',
      PASSWORD,
    );
    expect(user).toMatchObject({ isVerified: false, rating: 0, avatar: '' });
    expect(user.codeforcesHandle).toBeUndefined();
    await expect(auth.removeHandle(await get(id), 'atcoder')).rejects.toThrow(
      'your only verified handle',
    );
    expect(await get(id)).toMatchObject({ atcoderVerified: true });
  });

  it('leaves one handle when both are removed at the same moment', async () => {
    const id = await make({
      codeforcesHandle: 'cf_race',
      isVerified: true,
      links: { atcoder: 'ac_race' },
      atcoderVerified: true,
    });
    const me = await get(id);
    const results = await Promise.allSettled([
      auth.removeHandle(me, 'codeforces', PASSWORD),
      auth.removeHandle(me, 'atcoder'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const left = await get(id);
    expect(left.isVerified || left.atcoderVerified).toBe(true);
  });

  it('keeps Codeforces on an account with no email to reset its password with', async () => {
    const id = await make({
      email: undefined,
      emailVerified: false,
      codeforcesHandle: 'cf_only_way',
      isVerified: true,
      links: { atcoder: 'ac_other' },
      atcoderVerified: true,
    });
    await expect(
      auth.removeHandle(await get(id), 'codeforces', PASSWORD),
    ).rejects.toThrow('Confirm an account email first');
  });

  it('does not let the profile form touch a proven AtCoder handle', async () => {
    const id = await make({
      links: { atcoder: 'ac_form' },
      atcoderVerified: true,
    });
    const { user } = await auth.updateProfile(id, {
      links: { atcoder: '', github: 'octocat' },
    });
    expect(user).toMatchObject({
      links: expect.objectContaining({ atcoder: 'ac_form', github: 'octocat' }),
      atcoderVerified: true,
    });
  });

  it('shows other people nothing of a handle that was only typed', () => {
    const typed = {
      codeforcesHandle: 'famous',
      avatar: 'photo',
      rating: 3800,
      rank: 'legend',
    };
    expect(provenCodeforces(typed)).toEqual({
      codeforcesHandle: undefined,
      avatar: '',
      rating: 0,
      rank: 'Unrated',
    });
    expect(provenCodeforces({ ...typed, isVerified: true })).toEqual(typed);
  });
});
