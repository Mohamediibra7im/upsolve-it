/**
 * What this process has done since it started, for the admin area.
 * ponytail: in memory, so every deploy starts it again; the pages say "since
 * the last restart". Move it to a collection if the history ever matters.
 */
export const usage = {
  since: new Date(),
  mailSent: 0,
  mailFailed: 0,
  lastMailFailure: null as { at: Date; message: string } | null,
  runs: 0,
  runsFailed: 0,
  lastRunFailure: null as { at: Date; message: string } | null,
};

export type StatementFailure = {
  judge: string;
  contestId: number | string;
  index: string;
  times: number;
  lastAt: Date;
};

/** Newest first in the admin area; the oldest is dropped past this many. */
const MAX_FAILURES = 100;
const statementFailures = new Map<string, StatementFailure>();

const failureId = (key: Omit<StatementFailure, 'times' | 'lastAt'>) =>
  `${key.judge}:${key.contestId}:${key.index}`;

/** A statement its judge would not give, or that could not be read. */
export function noteStatementFailure(
  key: Omit<StatementFailure, 'times' | 'lastAt'>,
) {
  const id = failureId(key);
  const times = (statementFailures.get(id)?.times ?? 0) + 1;
  // put back at the end, so the map stays in order of the last failure
  statementFailures.delete(id);
  statementFailures.set(id, { ...key, times, lastAt: new Date() });
  if (statementFailures.size > MAX_FAILURES)
    statementFailures.delete(statementFailures.keys().next().value!);
}

export function forgetStatementFailure(
  key: Omit<StatementFailure, 'times' | 'lastAt'>,
) {
  statementFailures.delete(failureId(key));
}

export const listStatementFailures = () =>
  [...statementFailures.values()].reverse();
