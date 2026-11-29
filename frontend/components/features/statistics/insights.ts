import { averageEffectiveProblemRatingForSession } from "@/services/training/effectiveProblemRating";
import {
  isTrainingProblemCountedSolved,
  trainingSessionHasSolve,
} from "@/services/training/problemCountedSolved";
import {
  formatTrainingModeLabel,
  normalizeTrainingMode,
  TRAINING_MODE_ORDER,
} from "@/services/training/trainingModeLabel";
import type { Training } from "@/types/Training";
import type { TrainingMode } from "@/types/TrainingMode";

/** Everything the statistics page says about a history, worked out once. */

const solvedIn = (s: Training) =>
  s.problems.filter(isTrainingProblemCountedSolved).length;

const mean = (xs: number[]) =>
  xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

export function totals(history: Training[]) {
  const chrono = [...history].sort((a, b) => a.startTime - b.startTime);
  const withSolve = chrono.filter(trainingSessionHasSolve);
  const perfs = withSolve.map((s) => s.performance ?? 0);
  const problems = history.reduce((a, s) => a + s.problems.length, 0);
  const solved = history.reduce((a, s) => a + solvedIn(s), 0);
  return {
    sessions: history.length,
    first: chrono[0]?.startTime ?? null,
    problems,
    solved,
    rate: problems ? Math.round((solved / problems) * 100) : 0,
    averagePerformance: mean(perfs),
    bestPerformance: perfs.length ? Math.max(...perfs) : null,
    latestPerformance: perfs.at(-1) ?? null,
    trend: perfs.length >= 2 ? perfs.at(-1)! - perfs.at(-2)! : null,
    averageRating: mean(history.map(averageEffectiveProblemRatingForSession)),
  };
}

export type ModeLine = {
  mode: TrainingMode;
  label: string;
  sessions: number;
  problems: number;
  solved: number;
  rate: number;
  averagePerformance: number | null;
  bestPerformance: number | null;
};

export function byMode(history: Training[]): ModeLine[] {
  const groups = new Map<TrainingMode, Training[]>();
  for (const s of history) {
    const mode = normalizeTrainingMode(s.trainingMode);
    groups.set(mode, [...(groups.get(mode) ?? []), s]);
  }
  return TRAINING_MODE_ORDER.filter((m) => groups.has(m)).map((mode) => {
    const t = totals(groups.get(mode)!);
    return {
      mode,
      label: formatTrainingModeLabel(mode),
      sessions: t.sessions,
      problems: t.problems,
      solved: t.solved,
      rate: t.rate,
      averagePerformance: t.averagePerformance,
      bestPerformance: t.bestPerformance,
    };
  });
}

export type Tally = { key: string; tried: number; solved: number; rate: number };

const tally = (map: Map<string, Tally>, key: string, ok: boolean) => {
  const t = map.get(key) ?? { key, tried: 0, solved: 0, rate: 0 };
  t.tried += 1;
  if (ok) t.solved += 1;
  t.rate = Math.round((t.solved / t.tried) * 100);
  map.set(key, t);
};

/** Solve rate per topic, most practised first. */
export function byTag(history: Training[], limit = 10): Tally[] {
  const map = new Map<string, Tally>();
  for (const s of history)
    for (const p of s.problems)
      for (const tag of p.tags ?? [])
        tally(map, tag, isTrainingProblemCountedSolved(p));
  return [...map.values()]
    .sort((a, b) => b.tried - a.tried || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/** Solve rate per 100-point rating step, easiest first. */
export function byRating(history: Training[]): Tally[] {
  const map = new Map<string, Tally>();
  for (const s of history)
    for (const p of s.problems)
      if (p.rating)
        tally(
          map,
          String(Math.floor(p.rating / 100) * 100),
          isTrainingProblemCountedSolved(p),
        );
  return [...map.values()].sort((a, b) => Number(a.key) - Number(b.key));
}

/** The highest rating step up to which you solve at least half of everything (5+ tries). */
export function comfortZone(steps: Tally[]) {
  let tried = 0;
  let solved = 0;
  let zone: string | null = null;
  for (const s of steps) {
    tried += s.tried;
    solved += s.solved;
    if (tried >= 5 && solved * 2 >= tried) zone = s.key;
  }
  return zone;
}
