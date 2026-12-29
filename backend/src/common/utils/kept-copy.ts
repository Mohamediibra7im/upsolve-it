/** After a failed read, the source is left alone for this long. */
const RETRY_MS = 60 * 1000;

/**
 * Keeps one copy in memory of a list that is slow to read. Requests that come
 * while it loads wait for that one read. When a reload fails, the old copy is
 * given out; with no copy yet, the failure is.
 *
 * ponytail: one copy per process. A restart starts empty and reads once.
 */
export function keptCopy<T>(ttlMs: number, load: () => Promise<T>) {
  let kept: { value: T } | undefined;
  let failure: unknown;
  let nextAt = 0;
  let pending: Promise<void> | undefined;

  return async (nowMs: number = Date.now()): Promise<T> => {
    if (nowMs >= nextAt)
      pending ??= load()
        .then(
          (value) => {
            kept = { value };
            nextAt = nowMs + ttlMs;
          },
          (err: unknown) => {
            failure = err;
            nextAt = nowMs + RETRY_MS;
          },
        )
        .finally(() => {
          pending = undefined;
        });
    await pending;
    if (!kept) throw failure;
    return kept.value;
  };
}
