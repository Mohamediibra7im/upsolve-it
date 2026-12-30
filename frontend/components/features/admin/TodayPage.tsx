"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CircleCheck,
  KeyRound,
  Mail,
  Megaphone,
  MessageSquare,
  ServerCrash,
  TimerOff,
  type LucideIcon,
} from "lucide-react";
import { useAdmin } from "@/hooks/admin/useAdmin";
import { cn } from "@/lib/utils";
import { AdminHead } from "./AdminFrame";
import { healthChecks, type Health } from "./health";
import {
  at,
  DayBars,
  GoodOrLook,
  Load,
  Num,
  Panel,
  Period,
  plural,
  Row,
  span,
} from "./parts";

const PERIODS = [
  [1, "Today"],
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
] as const;
type Days = (typeof PERIODS)[number][0];
type Pair = { now: number; before: number };

type TodayData = {
  days: number;
  totalPeople: number;
  active: Pair;
  joined: Pair;
  sessions: Pair;
  solved: Pair;
  activeByDay: { day: string; people: number }[];
  needs: {
    feedback: { count: number; since: string | null };
    unconfirmed: number;
    leftOpen: number;
    failedLogins: { people: number; most: number };
    endingAnnouncement: { _id: string; title: string; endsAt: string } | null;
  };
  health: Health;
};

type Need = {
  Icon: LucideIcon;
  title: string;
  text: string;
  href: string;
  go: string;
};

/** What waits for an admin, the people who wait on us first. */
export function needsOf({ needs, health }: TodayData): Need[] {
  const { feedback, unconfirmed, leftOpen, failedLogins } = needs;
  const ending = needs.endingAnnouncement;
  const broken = healthChecks(health).filter((c) => !c.good);
  const since = (time: string) => span(Date.now() - Date.parse(time));
  const list: (Need | false | null)[] = [
    broken.length > 0 && {
      Icon: ServerCrash,
      title:
        broken.length === 1
          ? `${broken[0].name} needs a look`
          : `${broken.length} parts of the site need a look`,
      text:
        broken.length === 1
          ? broken[0].text
          : broken.map((c) => c.name).join(", "),
      href: "/admin/health",
      go: "Open health",
    },
    feedback.count > 0 && {
      Icon: MessageSquare,
      title: `${plural(feedback.count, "message")} to read`,
      text: feedback.since
        ? `The oldest has waited ${since(feedback.since)}`
        : "From people who use the site",
      href: "/admin/feedback",
      go: "Read now",
    },
    unconfirmed > 0 && {
      Icon: Mail,
      title: `${plural(unconfirmed, "person", "people")} never confirmed their email`,
      text: "They signed up in the last 7 days",
      href: "/admin/stuck",
      go: "Send again",
    },
    failedLogins.people > 0 && {
      Icon: KeyRound,
      title: `${plural(failedLogins.people, "account")} with many wrong passwords`,
      text: `Up to ${failedLogins.most} in the last 24 hours`,
      href: "/admin/security",
      go: "Look",
    },
    ending && {
      Icon: Megaphone,
      title: `"${ending.title}" ends soon`,
      text: `It comes down on ${at(ending.endsAt)}`,
      href: "/admin/announcements",
      go: "Extend",
    },
    leftOpen > 0 && {
      Icon: TimerOff,
      title: `${plural(leftOpen, "session")} left open`,
      text: "Their time ran out more than a day ago",
      href: "/admin/sessions?view=open",
      go: "End them",
    },
  ];
  return list.filter((n): n is Need => !!n);
}

function headline(count: number) {
  if (count === 0) return "All clear.";
  return count === 1 ? "1 thing needs you." : `${count} things need you.`;
}

export default function TodayPage() {
  const [days, setDays] = useState<Days>(1);
  const page = useAdmin<TodayData>(`today?days=${days}`, 60_000);
  const needs = page.data ? needsOf(page.data) : [];
  /** Beside each number: the same length of time before it. */
  const note = ({ now, before }: Pair) => {
    if (page.data?.days === 1)
      return `${before.toLocaleString("en")} yesterday`;
    const change = now - before;
    return `${change > 0 ? "+" : ""}${change.toLocaleString("en")} on the ${page.data?.days} days before`;
  };

  return (
    <>
      <AdminHead title={page.data ? headline(needs.length) : "Today"}>
        <Period options={PERIODS} value={days} onChange={setDays} />
      </AdminHead>
      <Load from={page} what="numbers">
        {(data) => (
          <>
            <div className="a-split">
              <Panel title="Do these first">
                <ul className="a-rows">
                  {needs.map((n, i) => (
                    <Row
                      key={n.href}
                      Icon={n.Icon}
                      lead={i === 0}
                      title={n.title}
                      text={n.text}
                    >
                      <Link
                        href={n.href}
                        className={cn("u-btn", i === 0 && "u-btn--primary")}
                      >
                        {n.go}
                      </Link>
                    </Row>
                  ))}
                  {needs.length === 0 && (
                    <Row
                      Icon={CircleCheck}
                      lead
                      title="Nothing waits for you"
                      text="New messages, stuck sign-ups and trouble show up here"
                    />
                  )}
                </ul>
              </Panel>
              <div
                className="a-nums"
                data-busy={(page.busy && data.days !== days) || undefined}
              >
                <Num
                  label="Active people"
                  value={data.active.now}
                  note={note(data.active)}
                />
                <Num
                  label="New people"
                  value={data.joined.now}
                  note={note(data.joined)}
                />
                <Num
                  label="Sessions"
                  value={data.sessions.now}
                  note={note(data.sessions)}
                />
                <Num
                  label="Problems solved"
                  value={data.solved.now}
                  note={note(data.solved)}
                />
              </div>
            </div>
            <div className="a-split">
              <DayBars
                title={`Active people, ${data.activeByDay.length} days`}
                days={data.activeByDay.map((d) => ({
                  day: d.day,
                  count: d.people,
                }))}
                unit={["person", "people"]}
              />
              <Panel title="Is everything running?">
                <ul className="a-rows">
                  {healthChecks(data.health)
                    .filter((c) => c.key !== "database")
                    .map((c) => (
                      <Row
                        key={c.key}
                        title={c.name}
                        text={c.text}
                        side={<GoodOrLook good={c.good} />}
                      />
                    ))}
                </ul>
              </Panel>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
