import type { Judge } from "@/types/TrainingProblem";

const NAME: Record<Judge, string> = {
  codeforces: "Codeforces",
  atcoder: "AtCoder",
};

/**
 * What to tell a member whose check found no accepted submission, in the
 * order of what they can do about it: a judge that did not answer, a handle
 * that is not connected (waiting will never help), and otherwise the wait
 * for AtCoder. An AtCoder accept is not read from AtCoder itself but from
 * AtCoder Problems, which collects it later: one was still missing there
 * seven minutes after it was accepted, so no number of minutes is promised.
 */
export function notFoundYet({
  connected,
  unreached,
}: {
  connected: Record<Judge, boolean>;
  /** Judges that could not be read on this check. */
  unreached: Judge[];
}) {
  if (unreached.length)
    return `${unreached.map((j) => NAME[j]).join(" and ")} could not be reached just now, so an accept there was not seen. Try again in a minute.`;
  const missing = (["codeforces", "atcoder"] as const).find(
    (judge) => !connected[judge],
  );
  if (missing)
    return `Your ${NAME[missing]} handle is not connected, so an accept on the ${NAME[missing]} problem cannot be seen. Add it in Settings.`;
  return "A Codeforces accept shows here within seconds. An AtCoder accept reaches us later, sometimes after ten minutes or more. It counts for the day it was accepted, and this page keeps checking.";
}
