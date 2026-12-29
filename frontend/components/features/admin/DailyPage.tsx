"use client";

import { useState } from "react";
import BrandIcon from "@/components/shared/BrandIcon";
import { useAdmin } from "@/hooks/admin/useAdmin";
import { JUDGE_NAMES, type Judge } from "@/types/Contest";
import { AdminHead } from "./AdminFrame";
import {
  at,
  DayBars,
  Load,
  Panel,
  plural,
  Quiet,
  Rating,
  Row,
  type Person,
} from "./parts";

type DailyData = {
  today: string;
  day: string;
  firstDay: string | null;
  problems: {
    judge: Judge;
    contestId: number | string;
    index: string;
    name: string;
    rating: number;
    url: string;
    solved: number;
  }[];
  solvers: { user: Person; judge: Judge; solvedAt: string | number }[];
  days: { day: string; solved: number }[];
};

const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

export default function DailyPage() {
  // empty: today
  const [day, setDay] = useState("");
  const page = useAdmin<DailyData>(`daily${day ? `?day=${day}` : ""}`, 60_000);

  return (
    <>
      <AdminHead />
      <Load from={page} what="daily problems">
        {({ today, day: shown, firstDay, problems, solvers, days }) => (
          <div className="a-stack">
            <div className="a-bar">
              <h2 className="t-h2">
                {shown === today ? "Today" : dayName(shown)}
              </h2>
              <label className="a-date ml-auto">
                <span>Day</span>
                <input
                  type="date"
                  className="u-input"
                  value={shown}
                  min={firstDay ?? undefined}
                  max={today}
                  onChange={(e) => setDay(e.target.value)}
                />
              </label>
            </div>
            {problems.length ? (
              <ul className="a-split a-half" data-busy={page.busy || undefined}>
                {problems.map((p) => (
                  <li key={p.judge} className="a-card">
                    <div className="a-card__line">
                      <Rating rating={p.rating} />
                      <span>{JUDGE_NAMES[p.judge]}</span>
                    </div>
                    <div className="a-row__text">
                      <b className="t-h3">{p.name}</b>
                      <span>
                        {p.solved
                          ? `${plural(p.solved, "person", "people")} solved it`
                          : "Nobody solved it yet"}
                      </span>
                    </div>
                    <div className="a-card__foot">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="u-btn"
                      >
                        <BrandIcon name={p.judge} />
                        Open {p.contestId}
                        {p.index}
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Quiet>
                {shown === today
                  ? "Not drawn yet. The first visitor of the day draws them."
                  : "No problems were drawn on this day."}
              </Quiet>
            )}
            <div className="a-split">
              <DayBars
                title="Solved, last 30 days"
                days={days.map((d) => ({ day: d.day, count: d.solved }))}
                unit={["solve", "solves"]}
                chosen={shown}
                onChoose={setDay}
              />
              <Panel
                title="Who solved them"
                aside={plural(solvers.length, "solve")}
              >
                {solvers.length ? (
                  <ul className="a-rows a-rows--tall">
                    {solvers.map((s) => (
                      <Row
                        key={`${s.user._id}${s.judge}`}
                        user={s.user}
                        text={`${JUDGE_NAMES[s.judge]}, ${at(s.solvedAt)}`}
                      />
                    ))}
                  </ul>
                ) : (
                  <Quiet>Nobody yet.</Quiet>
                )}
              </Panel>
            </div>
          </div>
        )}
      </Load>
    </>
  );
}
