"use client";

import { isTrainingProblemCountedSolved } from "@/services/training/problemCountedSolved";
import type { Training } from "@/types/Training";
import type { TrainingProblem } from "@/types/TrainingProblem";
import type { ModeLine, Tally } from "./figures";
import "./insights.css";

/** A share of the bar, tall or wide: the stylesheet lays the steps down on a phone. */
const size = (percent: number) =>
  ({ "--size": `${percent}%` }) as React.CSSProperties;

/** Solve rate per rating step: a column per step, its height the tries, the lit part the solves. */
export function RatingSteps({
  steps,
  comfort,
}: {
  steps: Tally[];
  comfort: string | null;
}) {
  if (steps.length === 0) return <p className="t-muted">No rated problems yet.</p>;
  const most = Math.max(...steps.map((s) => s.tried));
  return (
    <figure className="ins-steps">
      <ol aria-label="Solve rate by problem rating">
        {steps.map((s) => (
          <li
            key={s.key}
            data-comfort={s.key === comfort || undefined}
            title={`${s.key}: ${s.solved} of ${s.tried} solved`}
          >
            <span className="ins-steps__rate t-num">{s.rate}%</span>
            <span className="ins-steps__well">
              <span
                className="ins-steps__col"
                style={size(Math.max(8, (s.tried / most) * 100))}
              >
                <i style={size((s.solved / s.tried) * 100)} />
              </span>
            </span>
            <span className="ins-steps__key t-num">{s.key}</span>
            <span className="sr-only">
              {s.solved} of {s.tried} solved
            </span>
          </li>
        ))}
      </ol>
      {comfort && (
        <figcaption className="t-sm t-muted">
          Up to{" "}
          <b className="t-num text-ink">{comfort}</b> you solve at least half
          of what you meet. The steps above it are where the next gains are.
        </figcaption>
      )}
    </figure>
  );
}

/** Topics as equal tiles: name, solve rate in large type, a bar, and the count. */
export function TagTiles({ tags }: { tags: Tally[] }) {
  if (tags.length === 0) return <p className="t-muted">No topics yet.</p>;
  return (
    <ul className="ins-tiles" aria-label="Solve rate by topic">
      {tags.map((t) => (
        <li key={t.key} data-tone={tone(t.rate)}>
          <span className="ins-tiles__name">{t.key}</span>
          <span className="ins-tiles__rate t-num">
            {t.rate}
            <small>%</small>
          </span>
          <span className="ins-tiles__bar" aria-hidden="true">
            <i style={{ width: `${t.rate}%` }} />
          </span>
          <span className="ins-tiles__count t-num">
            {t.solved} of {t.tried} solved
          </span>
        </li>
      ))}
    </ul>
  );
}

const tone = (rate: number) =>
  rate >= 70 ? "good" : rate >= 40 ? "mid" : "low";

/** One lane per mode: name, sessions, a solve-rate track, average and best. */
export function ModeLanes({ modes }: { modes: ModeLine[] }) {
  return (
    <ul className="ins-lanes" aria-label="By mode">
      {modes.map((m) => (
        <li key={m.mode}>
          <div className="ins-lanes__head">
            <b>{m.label}</b>
            <span className="t-sm t-muted t-num">
              {m.sessions} {m.sessions === 1 ? "session" : "sessions"}
            </span>
          </div>
          <span className="ins-lanes__track" aria-hidden="true">
            <i style={{ width: `${m.rate}%` }} />
          </span>
          <div className="ins-lanes__nums t-num t-sm">
            <span>
              {m.solved}/{m.problems} · {m.rate}%
            </span>
            <span className="t-muted">
              avg <b className="text-ink">{m.averagePerformance ?? "-"}</b> ·
              best <b className="text-ink">{m.bestPerformance ?? "-"}</b>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export type SlotState = "solved" | "upsolved" | "missed";

export const slotState = (
  p: TrainingProblem,
  wasUpsolved: (p: TrainingProblem) => boolean,
): SlotState =>
  isTrainingProblemCountedSolved(p)
    ? "solved"
    : wasUpsolved(p)
      ? "upsolved"
      : "missed";

const STATE_WORD: Record<SlotState, string> = {
  solved: "solved in the session",
  upsolved: "upsolved after the session",
  missed: "not solved yet",
};

/** A session's problems as lettered slots that open the problem. */
export function SessionSlots({
  session,
  wasUpsolved,
  size = "md",
}: {
  session: Training;
  wasUpsolved: (p: TrainingProblem) => boolean;
  size?: "md" | "lg";
}) {
  return (
    <ol className="ins-slots" data-size={size}>
      {session.problems.map((p, i) => {
        const state = slotState(p, wasUpsolved);
        const letter = String.fromCharCode(65 + i);
        return (
          <li key={`${p.contestId}-${p.index}`}>
            <a
              href={p.url}
              target="_blank"
              rel="noreferrer"
              data-state={state}
              title={`${p.contestId}${p.index} · ${p.name} · ${p.rating ?? "unrated"} · ${STATE_WORD[state]}`}
            >
              {letter}
              <span className="sr-only">
                : {p.name}, {STATE_WORD[state]}
              </span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}
