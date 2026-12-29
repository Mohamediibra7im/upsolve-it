/** After a failed read, the source is left alone for this long. */
const RETRY_MS = 60 * 1000;

/**
 * Keeps one copy in memory of a list that is slow to read. Requests that come
 * while it loads wait for that one read. When a reload fails, the old copy is
 * given out; with no copy yet, the failure is. `force` reads again at once, and
 * `readAt` says when the copy was read (null before the first).
 *
 * ponytail: one copy per process. A restart starts empty and reads once.
 */
export function keptCopy<T>(ttlMs: number, load: () => Promise<T>) {
  let kept: { value: T } | undefined;
  let failure: unknown;
  let readAt: number | null = null;
  let nextAt = 0;
  let pending: Promise<void> | undefined;

  const read = async (
    nowMs: number = Date.now(),
    force = false,
  ): Promise<T> => {
    if (force || nowMs >= nextAt)
      pending ??= load()
        .then(
          (value) => {
            kept = { value };
            readAt = nowMs;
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
  return Object.assign(read, { readAt: () => readAt });
}
