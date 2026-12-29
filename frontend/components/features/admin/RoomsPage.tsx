"use client";

import { ChevronDown } from "lucide-react";
import BrandIcon from "@/components/shared/BrandIcon";
import { Badge } from "@/components/ui/badge";
import { useAdmin } from "@/hooks/admin/useAdmin";
import type { Judge } from "@/types/Contest";
import { AdminHead } from "./AdminFrame";
import { AdminState } from "./AdminState";
import {
  Face,
  Load,
  Paged,
  plural,
  Rating,
  Row,
  span,
  type Person,
} from "./parts";
import { modeName } from "./SessionText";

type Room = {
  code: string;
  host: Person | null;
  mode: string;
  level?: string | number;
  durationMinutes: number;
  status: "lobby" | "running" | "ended" | "closed";
  startTime: number | null;
  endTime: number | null;
  createdAt: string;
  problems: {
    judge: Judge;
    contestId: number | string;
    index: string;
    name: string;
    rating: number;
    url: string;
  }[];
  members: {
    user: Person | null;
    solved: number;
    tried: number;
    left: boolean;
  }[];
};

const STATUS = {
  lobby: ["pending", "Waiting to start"],
  running: ["solved", "Running"],
  ended: ["line", "Over"],
  closed: ["line", "Closed"],
} as const;

function when(r: Room, now: number) {
  if (r.status === "running" && r.endTime)
    return `${span(r.endTime - now)} left`;
  return `made ${span(now - Date.parse(r.createdAt))} ago`;
}

function RoomCard({ room: r, now }: { room: Room; now: number }) {
  const [variant, word] = STATUS[r.status];
  const inside = r.members.filter((m) => !m.left).length;
  return (
    <li className="a-card">
      <div className="a-card__line">
        <b className="a-code">{r.code}</b>
        <Badge variant={variant}>{word}</Badge>
      </div>
      <div className="a-row__text">
        <b>
          {modeName(r.mode)}
          {r.level ? `, level ${r.level}` : ""}
        </b>
        <span>
          {r.durationMinutes} min, {plural(r.problems.length, "problem")},{" "}
          {when(r, now)}
        </span>
      </div>
      <div className="a-card__line">
        <span className="a-faces">
          {r.members
            .slice(0, 6)
            .map((m, i) => m.user && <Face key={i} user={m.user} size={34} />)}
        </span>
        <span>
          {inside} of {plural(r.members.length, "person", "people")} inside
        </span>
      </div>
      <details className="a-more">
        <summary className="u-btn">
          Open room
          <ChevronDown aria-hidden="true" />
        </summary>
        <h3>People</h3>
        <ul className="a-rows">
          {r.members.map((m, i) => (
            <Row
              key={i}
              user={m.user}
              text={`${m.solved} of ${r.problems.length} solved${m.tried ? `, ${m.tried} tried` : ""}${m.user && m.user._id === r.host?._id ? ", host" : ""}`}
              side={m.left ? <Badge variant="line">Left</Badge> : undefined}
            />
          ))}
        </ul>
        {r.problems.length > 0 && (
          <>
            <h3>Problems</h3>
            <ul className="a-rows">
              {r.problems.map((p) => (
                <Row
                  key={`${p.judge}${p.contestId}${p.index}`}
                  title={p.name}
                  text={<Rating rating={p.rating} />}
                >
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="u-btn"
                  >
                    <BrandIcon name={p.judge} />
                    {p.contestId}
                    {p.index}
                  </a>
                </Row>
              ))}
            </ul>
          </>
        )}
      </details>
    </li>
  );
}

export default function RoomsPage() {
  const page = useAdmin<{ now: number; rooms: Room[] }>("rooms", 60_000);
  return (
    <>
      <AdminHead />
      <Load from={page} what="rooms">
        {({ rooms, now }) => (
          <>
            <p className="t-muted mb-6">
              {plural(rooms.length, "room")} in the last two days. A room is
              deleted two days after it was made.
            </p>
            {rooms.length ? (
              <Paged
                items={rooms}
                size={12}
                className="a-cards a-cards--wide items-start"
              >
                {(r) => <RoomCard key={r.code} room={r} now={now} />}
              </Paged>
            ) : (
              <AdminState
                title="No rooms yet"
                description="Rooms people made in the last two days show up here."
              />
            )}
          </>
        )}
      </Load>
    </>
  );
}
