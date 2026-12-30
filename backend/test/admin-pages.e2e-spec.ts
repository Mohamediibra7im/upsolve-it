import { INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Types } from 'mongoose';
import nodemailer from 'nodemailer';
import request from 'supertest';
import { configureHttpApplication } from '../src/common/http/configure-http';
import { noteStatementFailure } from '../src/common/utils/usage';
import { AdminModule } from '../src/modules/admin/admin.module';
import { AdminPagesModule } from '../src/modules/admin/pages/admin-pages.module';
import { SEEDED_ANNOUNCEMENTS } from '../src/modules/announcements/announcements.seed';
import { AnnouncementsModule } from '../src/modules/announcements/announcements.module';
import { AnnouncementsService } from '../src/modules/announcements/announcements.service';
import { AuthService } from '../src/modules/auth/auth.service';
import { PresenceService } from '../src/modules/presence/presence.service';
import { RemindersService } from '../src/modules/reminders/reminders.service';

jest.setTimeout(120_000);

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// The real modules, guards and validation on a real database. No email
// leaves: the transport is a stand-in.
describe('admin pages', () => {
  let mongo: MongoMemoryReplSet;
  let app: INestApplication;
  let db: Connection;
  let boss: any;
  let member: any;
  let waiting: any;
  const sendMail = jest.fn().mockResolvedValue({});
  const tokens: Record<string, string> = {};

  const call = (
    method: 'get' | 'post' | 'patch' | 'put' | 'delete',
    path: string,
    who?: string,
    body?: object,
  ) => {
    const r = request(app.getHttpServer())[method](`/api${path}`);
    return (who ? r.set('Authorization', `Bearer ${tokens[who]}`) : r).send(
      body,
    );
  };

  const problem = (contestId: number, extra = {}) => ({
    problemId: `${contestId}_A`,
    contestId,
    index: 'A',
    name: `P${contestId}`,
    rating: 1200,
    url: `https://codeforces.com/contest/${contestId}/problem/A`,
    ...extra,
  });
  const session = (user: any, extra = {}) =>
    db.model('Training').create({
      user: user._id,
      startTime: Date.now() - HOUR,
      endTime: Date.now() + HOUR,
      performance: 0,
      problems: [problem(1)],
      status: 'active',
      ...extra,
    });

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
              SMTP_EMAIL: 'bot@example.com',
              SMTP_PASSWORD: 'x',
            }),
          ],
        }),
        MongooseModule.forRoot(mongo.getUri('admin_pages_test')),
        AdminModule,
        AdminPagesModule,
        AnnouncementsModule,
      ],
    }).compile();
    jest
      .spyOn(nodemailer, 'createTransport')
      .mockReturnValue({ sendMail } as any);
    app = module.createNestApplication();
    configureHttpApplication(app, app.get(ConfigService));
    await app.init();
    db = app.get(getConnectionToken());

    const users = db.model('User');
    const old = new Date(Date.now() - 2 * DAY);
    [boss, member, waiting] = await users.create([
      { username: 'boss', password: 'x', role: 'admin', isVerified: true },
      {
        username: 'member',
        password: 'secret-hash',
        email: 'member@example.com',
        emailVerified: true,
        createdAt: old,
      },
      {
        username: 'waiting',
        password: 'x',
        email: 'waiting@example.com',
        createdAt: old,
      },
    ]);
    // reminders sign with a secret of their own, so this one is spelled out
    const jwt = new JwtService({
      secret: 'test-access-secret-at-least-32-characters',
    });
    for (const u of [boss, member])
      tokens[u.username] = await jwt.signAsync({
        userId: String(u._id),
        type: 'access',
      });
    await db.model('RefreshToken').create({
      jti: 'secret-jti',
      token: 'secret-token-hash',
      userId: member._id,
      expiresAt: new Date(Date.now() + DAY),
      deviceInfo: 'Firefox',
    });
  });
  afterAll(async () => {
    await app?.close();
    await mongo?.stop();
  });

  it('answers nobody but an admin, on every route', async () => {
    const id = String(new Types.ObjectId());
    const routes: ['get' | 'post' | 'patch' | 'put' | 'delete', string][] = [
      ...[
        'today',
        'users',
        `users/${id}`,
        'stuck',
        'security',
        'sessions',
        'rooms',
        'daily',
        'problems',
        'health',
        'reminders',
        'feedback',
        'logs',
        'logs/keep',
        'announcements',
      ].map((p): ['get', string] => ['get', p]),
      ['post', `users/${id}/resend-email`],
      ['post', 'users/lock-batch'],
      ['post', `sessions/${id}/end`],
      ['post', 'sessions/end-chosen'],
      ['post', 'sessions/end-open'],
      ['post', 'problems/clear-statement'],
      ['post', 'health/refresh'],
      ['post', 'reminders/run'],
      ['patch', 'logs/keep'],
      ['patch', `feedback/${id}`],
      ['delete', `feedback/${id}`],
      ['put', `feedback/${id}/reply`],
      ['patch', `announcements/${id}/published`],
    ];
    for (const [method, path] of routes) {
      const nobody = await call(method, `/admin/${path}`, undefined, {});
      expect([path, nobody.status]).toEqual([path, 401]);
      const outsider = await call(method, `/admin/${path}`, 'member', {});
      expect([path, outsider.status]).toEqual([path, 403]);
    }
  });

  it('never sends a hash, a code or a token about a person', async () => {
    const { body } = await call('get', `/admin/users/${member._id}`, 'boss');
    expect(body.user).toMatchObject({ username: 'member', online: false });
    // the open login is listed, without what would open it
    expect(body.logins).toMatchObject([{ deviceInfo: 'Firefox' }]);
    const text = JSON.stringify(body);
    for (const secret of ['secret-', 'CodeHash', 'password'])
      expect(text).not.toContain(secret);
    await call('get', '/admin/users/nonsense', 'boss').expect(404);
  });

  it('counts running, left open and finished sessions apart, and ends only an open one', async () => {
    const running = await session(member);
    const left = await session(member, { endTime: Date.now() - 1 });
    await session(member, {
      status: 'completed',
      endTime: Date.now() - 1,
      performance: 1500,
      problems: [problem(1, { isSolved: true }), problem(2, { attempts: 3 })],
    });
    await session(member, { status: 'abandoned', endTime: Date.now() - 1 });

    const { body } = await call('get', '/admin/sessions?view=open', 'boss');
    // left over from before midnight UTC when the test runs just after it
    expect(body.counts).toMatchObject({ running: 1, open: 1 });
    expect(body.sessions.map((s: any) => s._id)).toEqual([String(left._id)]);
    // running and given-up sessions do not pull the average down
    expect(body.modes).toEqual([
      { mode: 'ladder', sessions: 4, finished: 1, solved: 1, average: 1500 },
    ]);

    await call('post', `/admin/sessions/${left._id}/end`, 'boss').expect(201);
    await call('post', `/admin/sessions/${left._id}/end`, 'boss').expect(404);
    expect(await db.model('Training').findById(left._id)).toMatchObject({
      status: 'abandoned',
      performance: 0,
    });
    expect((await db.model('Training').findById(running._id))!.status).toBe(
      'active',
    );

    const insights = await call('get', '/admin/problems?days=30', 'boss');
    expect(insights.body.failed).toMatchObject([
      { contestId: 2, failed: 1, shown: 1 },
    ]);
    // the running session's problem is not "skipped"
    expect(insights.body.skipped).toMatchObject([
      { contestId: 1, skipped: 2, solved: 1, shown: 3 },
    ]);
  });

  it('ends the chosen sessions, or all left open, and never a running one', async () => {
    const trainings = db.model('Training');
    const mine = { user: waiting._id };
    const left = await Promise.all(
      Array.from({ length: 14 }, (_, i) =>
        session(waiting, { endTime: Date.now() - DAY - i * HOUR }),
      ),
    );
    const running = await session(waiting);
    // its owner's page may still be sending the result
    const justOver = await session(waiting, { endTime: Date.now() - 1000 });
    const open = async (page: number) =>
      (await call('get', `/admin/sessions?view=open&page=${page}`, 'boss'))
        .body;
    const [one, two] = [await open(1), await open(2)];
    expect([one.sessions.length, two.sessions.length]).toEqual([12, 3]);
    expect(
      new Set([...one.sessions, ...two.sessions].map((s: any) => s._id)).size,
    ).toBe(15);
    // past the end: the last page there is
    expect(await open(9)).toMatchObject({ page: 2, counts: { open: 15 } });

    for (const bad of [{}, { sessionIds: [] }, { sessionIds: ['all'] }])
      await call('post', '/admin/sessions/end-chosen', 'boss', bad).expect(400);
    const ids = [left[0], left[1], left[1]].map((s) => String(s._id));
    const chosen = { sessionIds: [...ids, String(new Types.ObjectId())] };
    const end = () =>
      call('post', '/admin/sessions/end-chosen', 'boss', chosen);
    expect((await end()).body).toEqual({ ended: 2 });
    expect((await end()).body).toEqual({ ended: 0 });

    const all = () => call('post', '/admin/sessions/end-open', 'boss');
    expect((await all()).body).toEqual({ ended: 12 });
    expect((await all()).body).toEqual({ ended: 0 });
    const still = await trainings.find({ ...mine, status: 'active' });
    expect(still.map((s: any) => String(s._id)).sort()).toEqual(
      [running, justOver].map((s) => String(s._id)).sort(),
    );
    const logged = await db
      .model('AuditLog')
      .find({ action: 'END_OPEN_SESSIONS' });
    expect(logged).toMatchObject([{ details: { sessions: 12 } }]);
    await trainings.deleteMany(mine);
  });

  it('keeps the log as long as an admin says, a year at most', async () => {
    const path = '/admin/logs/keep';
    expect((await call('get', path, 'boss')).body.days).toBe(365);
    for (const days of [0, 1, 366, -30, 'all', null, undefined])
      await call('patch', path, 'boss', { days }).expect(400);
    await call('patch', path, 'boss', { days: 90 }).expect(200);
    expect((await call('get', path, 'boss')).body.days).toBe(90);
    const { body } = await call(
      'get',
      '/admin/logs?action=CHANGE_LOG_TIME',
      'boss',
    );
    expect(body.logs).toMatchObject([
      { details: { from: '365 days', to: '90 days' } },
    ]);
  });

  it('gives Today the period asked for, beside the one before it', async () => {
    await session(member, {
      startTime: Date.now() - 10 * DAY,
      endTime: Date.now() - 10 * DAY + HOUR,
      status: 'completed',
      problems: [problem(3, { isSolved: true })],
    });
    const week = (await call('get', '/admin/today?days=7', 'boss')).body;
    expect(week.sessions).toEqual({ now: 4, before: 1 });
    expect(week.solved).toEqual({ now: 1, before: 1 });
    expect(week.activeByDay).toHaveLength(30);
    expect(week.needs).toMatchObject({ unconfirmed: 1, leftOpen: 0 });
    const month = (await call('get', '/admin/today?days=30', 'boss')).body;
    expect(month.sessions).toEqual({ now: 5, before: 0 });
  });

  it('lists who is stuck and mails them again, at most once a minute', async () => {
    const { body } = await call('get', '/admin/stuck?kind=email', 'boss');
    expect(body.counts.email).toBe(1);
    expect(body.people).toMatchObject([
      { username: 'waiting', emailSentAt: null, sessionsStarted: 0 },
    ]);
    const path = `/admin/users/${waiting._id}/resend-email`;
    await call('post', path, 'boss').expect(201);
    expect(sendMail.mock.calls[0][0].to).toBe('waiting@example.com');
    await call('post', path, 'boss').expect(429);
    await call(
      'post',
      `/admin/users/${member._id}/resend-email`,
      'boss',
    ).expect(400);
    expect(sendMail).toHaveBeenCalledTimes(1);
  });

  it('keeps failed log-ins of real accounts, never what was typed', async () => {
    const auth = app.get(AuthService);
    const users = db.model('User');
    const bcrypt = await import('bcryptjs');
    await users.updateOne(
      { _id: member._id },
      { password: await bcrypt.hash('right', 4) },
    );
    for (const name of ['member', 'member', 'nobody-here'])
      await expect(auth.login(name, 'typed-wrong', '10.0.0.1')).rejects.toThrow(
        'Invalid credentials',
      );
    const { body } = await call('get', '/admin/security', 'boss');
    expect(body.failed).toMatchObject([
      { user: { username: 'member' }, times: 2, addresses: 1 },
    ]);
    const kept = await db.model('AuditLog').find({ action: 'LOGIN_FAILED' });
    expect(JSON.stringify(kept)).not.toMatch(/typed-wrong|nobody-here/);
  });

  it('locks many at once and leaves admins alone', async () => {
    const { body } = await call('post', '/admin/users/lock-batch', 'boss', {
      userIds: [String(boss._id), String(waiting._id)],
      locked: true,
    });
    expect(body).toEqual({ changed: 1, skipped: 1 });
    const locked = await db.model('User').find({ locked: true });
    expect(locked.map((u: any) => u.username)).toEqual(['waiting']);
    await call('post', `/admin/users/${waiting._id}/resend-email`, 'boss')
      // a locked account is not mailed
      .expect(403);
  });

  it('says whose role changed, and never leaves the site without an admin', async () => {
    await call('patch', '/admin/users', 'boss', {
      userId: String(waiting._id),
      role: 'admin',
    }).expect(200);
    const logged = await db
      .model('AuditLog')
      .findOne({ action: 'UPDATE_ROLE' });
    expect((logged as any).details).toMatchObject({
      targetUsername: 'waiting',
      newRole: 'admin',
      previousRole: 'user',
    });
    await call('patch', '/admin/users', 'boss', {
      userId: String(boss._id),
      role: 'user',
    }).expect(403);
    await db.model('User').updateOne({ _id: waiting._id }, { role: 'user' });
  });

  it('takes feedback from anyone, as plain text only', async () => {
    await call('post', '/feedback', undefined, {
      kind: 'bug',
      message: '  <b>The timer</b> stops  ',
      page: '/training',
      email: 'visitor@example.com',
    }).expect(201);
    await call('post', '/feedback', 'member', {
      kind: 'idea',
      message: 'More rooms',
      email: 'someone-else@example.com',
    }).expect(201);
    for (const bad of [
      { kind: 'bug', message: '' },
      { kind: 'bug', message: 'x'.repeat(2001) },
      { kind: 'spam', message: 'x' },
      { kind: 'bug', message: 'x', page: 'https://evil.example' },
      { kind: 'bug', message: 'x', page: '//evil.example' },
      { kind: 'bug', message: 'x', email: 'not-an-address' },
    ])
      await call('post', '/feedback', undefined, bad).expect(400);

    const { body } = await call('get', '/admin/feedback', 'boss');
    expect(body).toMatchObject({ open: 2, closed: 0 });
    expect(body.messages).toMatchObject([
      // a member's own address is used, not the one they typed
      { kind: 'idea', email: null, user: { email: 'member@example.com' } },
      {
        message: '<b>The timer</b> stops',
        page: '/training',
        email: 'visitor@example.com',
        user: null,
      },
    ]);
    const id = body.messages[0]._id;
    await call('patch', `/admin/feedback/${id}`, 'boss', { done: true });
    await call('delete', `/admin/feedback/${body.messages[1]._id}`, 'boss');
    const after = (await call('get', '/admin/feedback?done=1', 'boss')).body;
    expect(after).toMatchObject({ open: 0, closed: 1 });
  });

  it('answers a member on the site, once, and shows the answer to nobody else', async () => {
    const send = jest.spyOn(app.get(PresenceService), 'send');
    const mine = await db
      .model('Feedback')
      .create({ kind: 'bug', message: 'It is broken', user: member._id });
    const visitors = await db
      .model('Feedback')
      .create({ kind: 'idea', message: 'Hello', email: 'v@example.com' });
    const url = `/admin/feedback/${mine._id}/reply`;
    const replies = async (who: string) =>
      (await call('get', '/feedback/replies', who).expect(200)).body.replies;

    for (const reply of ['', '   ', 'x'.repeat(5001), 'a\u202Eb', 5])
      await call('put', url, 'boss', { reply }).expect(400);
    await call('put', `/admin/feedback/${visitors._id}/reply`, 'boss', {
      reply: 'Hi',
    }).expect(400);
    await call('put', `/admin/feedback/${new Types.ObjectId()}/reply`, 'boss', {
      reply: 'Hi',
    }).expect(404);
    expect(await replies('member')).toEqual([]);
    expect(send).not.toHaveBeenCalled();

    const first = await call('put', url, 'boss', {
      reply: '**Fixed**\r\n\r\n\tcode',
    }).expect(200);
    expect(first.body).toEqual({ first: true });
    expect(send).toHaveBeenCalledWith([String(member._id)], {
      type: 'reply',
      id: String(mine._id),
    });
    const [got] = await replies('member');
    expect(got).toMatchObject({
      message: 'It is broken',
      reply: '**Fixed**\n\n    code',
      seenAt: null,
    });
    expect((await db.model('Feedback').findById(mine._id)).done).toBe(true);

    // nobody else sees it, or can mark it as opened
    await call('get', '/feedback/replies').expect(401);
    expect(await replies('boss')).toEqual([]);
    await call('post', `/feedback/replies/${mine._id}/read`, 'boss');
    expect((await replies('member'))[0].seenAt).toBeNull();

    await call('post', `/feedback/replies/${mine._id}/read`, 'member');
    const { seenAt } = (await replies('member'))[0];
    expect(seenAt).toBeTruthy();
    await call('post', `/feedback/replies/${mine._id}/read`, 'member');

    // a correction keeps its place, stays opened and tells nobody
    const again = await call('put', url, 'boss', { reply: 'Fixed.' });
    expect(again.body).toEqual({ first: false });
    expect(send).toHaveBeenCalledTimes(1);
    expect((await replies('member'))[0]).toMatchObject({
      reply: 'Fixed.',
      seenAt,
      repliedAt: got.repliedAt,
    });
    const log = await db
      .model('AuditLog')
      .findOne({ action: 'ANSWER_FEEDBACK' });
    expect(String(log.performedBy)).toBe(String(boss._id));
    send.mockRestore();
    await db.model('Feedback').deleteMany({ _id: [mine._id, visitors._id] });
  });

  it('keeps a deleted built-in announcement deleted, and refuses one that has ended', async () => {
    const [{ _id: seeded }] = SEEDED_ANNOUNCEMENTS;
    const service = app.get(AnnouncementsService);
    await service.onModuleInit();
    const before = (await call('get', '/admin/announcements', 'boss')).body;
    expect(before.total).toBe(SEEDED_ANNOUNCEMENTS.length);
    await call('delete', `/admin/announcements/${seeded}`, 'boss').expect(200);
    await service.onModuleInit();
    const after = (await call('get', '/admin/announcements', 'boss')).body;
    expect(after.total).toBe(SEEDED_ANNOUNCEMENTS.length - 1);

    const ended = {
      title: 'Late',
      message: 'Too late',
      audience: 'everyone',
      endsAt: new Date(Date.now() - HOUR).toISOString(),
    };
    await call('post', '/admin/announcements', 'boss', {
      ...ended,
      published: true,
    }).expect(400);
    const draft = await call('post', '/admin/announcements', 'boss', {
      ...ended,
      published: false,
    }).expect(201);
    await call(
      'patch',
      `/admin/announcements/${draft.body._id}/published`,
      'boss',
      { published: true },
    ).expect(400);
  });

  it('shows a day of the daily problem and never draws one itself', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const empty = (await call('get', '/admin/daily', 'boss')).body;
    expect(empty).toMatchObject({ day: today, problems: [], firstDay: null });
    await db.model('DailyProblem').create({
      day: today,
      judge: 'codeforces',
      contestId: 4,
      index: 'A',
      name: 'Watermelon',
      rating: 800,
      url: 'https://codeforces.com/problemset/problem/4/A',
    });
    await db.model('DailySolve').create({
      user: member._id,
      day: today,
      judge: 'codeforces',
      solvedAt: Date.now(),
    });
    const { body } = await call('get', '/admin/daily', 'boss');
    expect(body.problems).toMatchObject([{ name: 'Watermelon', solved: 1 }]);
    expect(body.solvers).toMatchObject([{ user: { username: 'member' } }]);
    expect(body.days.at(-1)).toEqual({ day: today, solved: 1 });
    const list = (await call('get', '/admin/users', 'boss')).body;
    expect(list.users.find((u: any) => u.username === 'member')).toMatchObject({
      streak: 1,
    });
  });

  it('clears a kept statement and its failure', async () => {
    const key = { judge: 'codeforces', contestId: 2301, index: 'A' };
    await db.model('ProblemStatement').create({ ...key, sourceUrl: 'x' });
    noteStatementFailure(key);
    const seen = (await call('get', '/admin/problems', 'boss')).body;
    expect(seen.unreadable).toMatchObject([{ ...key, times: 1 }]);
    expect(
      (await call('post', '/admin/problems/clear-statement', 'boss', key)).body,
    ).toEqual({ cleared: true });
    const after = (await call('get', '/admin/problems', 'boss')).body;
    expect(after.unreadable).toEqual([]);
  });

  it('starts a reminder run and says how it went', async () => {
    const reminders = app.get(RemindersService);
    await db
      .model('User')
      .updateOne({ _id: member._id }, { weeklyReminder: true });
    const before = (await call('get', '/admin/reminders', 'boss')).body;
    expect(before).toMatchObject({
      running: false,
      lastRun: null,
      switchedOn: 1,
      dueCount: 1,
      people: [{ username: 'member' }],
    });
    // nothing waits in the queue, so nobody is mailed
    sendMail.mockClear();
    expect((await call('post', '/admin/reminders/run', 'boss')).body).toEqual({
      started: true,
    });
    expect(reminders.startNow()).toEqual({ started: false });
    let run: any;
    for (let i = 0; i < 60 && !run?.lastRun?.finishedAt; i++) {
      await new Promise((r) => setTimeout(r, 100));
      run = (await call('get', '/admin/reminders', 'boss')).body;
    }
    expect(run).toMatchObject({
      running: false,
      dueCount: 0,
      lastRun: { sent: 0, failed: 0 },
    });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('reports health from what this process has seen', async () => {
    const { body } = await call('get', '/admin/health', 'boss');
    expect(body).toMatchObject({
      database: { status: 'up' },
      mail: { configured: true, sent: 1, failed: 0 },
      runner: { configured: true },
    });
    await call('post', '/admin/health/refresh', 'boss', {
      judge: 'topcoder',
    }).expect(400);
  });
});
