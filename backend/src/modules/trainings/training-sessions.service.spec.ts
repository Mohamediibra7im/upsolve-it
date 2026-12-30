import { TrainingSessionsService } from './training-sessions.service';

const USER = '507f1f77bcf86cd799439011';
const SESSION = '507f1f77bcf86cd799439012';

/** A mongoose query that resolves to `value` whatever is chained on it. */
const query = (value: unknown) => {
  const q: Record<string, unknown> = {};
  for (const m of ['sort', 'select']) q[m] = () => q;
  q.lean = () => Promise.resolve(value);
  return q;
};

const build = (model: Record<string, jest.Mock>) =>
  new TrainingSessionsService(
    model as never,
    {} as never,
    {} as never,
    {} as never,
    { run: (work: () => Promise<unknown>) => work() } as never,
    {} as never,
  );

describe('TrainingSessionsService', () => {
  it('finds the running session of this person and the status of the held one', async () => {
    const running = { _id: SESSION, status: 'active' };
    const findOne = jest
      .fn()
      .mockReturnValueOnce(query(running))
      .mockReturnValueOnce(query({ status: 'completed' }));
    const before = Date.now();
    const got = await build({ findOne }).getActive(USER, SESSION);

    expect(got).toEqual({ session: running, haveStatus: 'completed' });
    const [filter] = findOne.mock.calls[0] as [Record<string, any>];
    expect(String(filter.user)).toBe(USER);
    expect(filter.status).toBe('active');
    // one that ran out without being ended is not picked up again
    expect(filter.endTime.$gt).toBeGreaterThanOrEqual(before);
  });

  it('asks nothing about a held session it was not given', async () => {
    const findOne = jest.fn().mockReturnValue(query(null));
    const got = await build({ findOne }).getActive(USER, 'not-an-id');
    expect(got).toEqual({ session: null, haveStatus: null });
    expect(findOne).toHaveBeenCalledTimes(1);
  });

  it('abandons a running session, and only its owner can', async () => {
    const save = jest.fn();
    const session = { user: USER, status: 'active', save };
    const findById = jest.fn().mockResolvedValue(session);
    const service = build({ findById });

    await service.abandonSession(USER, SESSION);
    expect(session.status).toBe('abandoned');
    await service.abandonSession(USER, SESSION);
    expect(save).toHaveBeenCalledTimes(1);
    await expect(service.abandonSession(SESSION, SESSION)).rejects.toThrow(
      'Session not found',
    );
  });

  it('keeps a break in the session, and refuses a clock that makes no sense', async () => {
    const session = {
      user: USER,
      status: 'active',
      startTime: 1000,
      endTime: 5000,
      problems: [],
      markModified: jest.fn(),
      save: jest.fn(),
    } as Record<string, unknown>;
    const service = build({ findById: jest.fn().mockResolvedValue(session) });

    await service.syncSession(USER, SESSION, {
      clock: { endTime: 9000, breakUntil: 4000, breakUsedMs: 4000 },
    });
    expect(session).toMatchObject({
      endTime: 9000,
      breakUntil: 4000,
      breakUsedMs: 4000,
    });
    await expect(
      service.syncSession(USER, SESSION, {
        clock: { endTime: 500, breakUsedMs: 0 },
      }),
    ).rejects.toThrow('Invalid session clock');
  });
});
