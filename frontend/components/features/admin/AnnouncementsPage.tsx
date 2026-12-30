"use client";

import { useState } from "react";
import {
  CalendarClock,
  CircleOff,
  Eye,
  EyeOff,
  PencilLine,
  Plus,
  Radio,
  Send,
  Trash2,
} from "lucide-react";
import { useToast } from "@/components/providers/Toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  deleteAnnouncement,
  publishAnnouncement,
  useAdminAnnouncements,
} from "@/hooks/admin/useAdminAnnouncements";
import { useAct } from "@/hooks/admin/useAdmin";
import type { Announcement } from "@/types/Announcement";
import { AdminHead } from "./AdminFrame";
import { AdminState } from "./AdminState";
import { AnnouncementEditor } from "./AnnouncementEditor";
import { Ask, at, Chips, Load, Pager, type Question } from "./parts";

type State = "live" | "scheduled" | "draft" | "ended";
const PAGE = 12;

/** Where an announcement stands right now. */
const stateOf = ({ published, startsAt, endsAt }: Announcement): State => {
  const now = Date.now();
  if (!published) return "draft";
  if (endsAt && Date.parse(endsAt) <= now) return "ended";
  if (startsAt && Date.parse(startsAt) > now) return "scheduled";
  return "live";
};
const STATES = {
  live: { label: "Live", variant: "solved", Icon: Radio },
  scheduled: { label: "Scheduled", variant: "pending", Icon: CalendarClock },
  draft: { label: "Draft", variant: "line", Icon: PencilLine },
  ended: { label: "Ended", variant: undefined, Icon: CircleOff },
} as const;

function StateBadge({ state }: { state: State }) {
  const { label, variant, Icon } = STATES[state];
  return (
    <Badge variant={variant}>
      <Icon />
      {label}
    </Badge>
  );
}

const windowOf = (a: Announcement) =>
  `${a.startsAt ? `From ${at(a.startsAt)}` : "From when it is published"} ${a.endsAt ? `to ${at(a.endsAt)}` : "with no end"}`;

export default function AnnouncementsPage() {
  const page = useAdminAnnouncements();
  const { busy, act } = useAct();
  const { toast } = useToast();
  const [shown, setShown] = useState<State | "all">("all");
  const [current, setCurrent] = useState(1);
  const [question, setQuestion] = useState<Question | null>(null);
  // null: closed. { announcement: null }: writing a new one.
  const [editor, setEditor] = useState<{
    announcement: Announcement | null;
  } | null>(null);

  const change = async (
    a: Announcement,
    work: () => Promise<void>,
    done: string,
  ) => {
    if (await act(a._id, work, done, "The announcement did not change."))
      await page.mutate();
  };
  const publish = (a: Announcement) =>
    setQuestion(
      a.published
        ? {
            title: "Take this announcement down?",
            body: `Visitors stop seeing "${a.title}". The text stays here as a draft.`,
            yes: "Take it down",
            Icon: EyeOff,
            run: () =>
              change(
                a,
                () => publishAnnouncement(a._id, false),
                "It is down. The text is a draft now.",
              ),
          }
        : {
            title: "Publish this announcement?",
            body: `"${a.title}" opens in front of ${a.audience === "members" ? "everyone who is logged in" : "every visitor"}.`,
            yes: "Publish",
            Icon: Send,
            run: () =>
              change(
                a,
                () => publishAnnouncement(a._id, true),
                "It is published.",
              ),
          },
    );
  const remove = (a: Announcement) =>
    setQuestion({
      title: "Delete this announcement?",
      body: `"${a.title}" is removed for good. To hide it and keep the text, take it down instead.`,
      yes: "Delete it",
      Icon: Trash2,
      danger: true,
      run: () =>
        change(a, () => deleteAnnouncement(a._id), "The announcement is gone."),
    });

  return (
    <>
      <AdminHead />
      <Load from={page} what="announcements">
        {(all) => {
          const matching = all.filter(
            (a) => shown === "all" || stateOf(a) === shown,
          );
          const now = Math.min(
            current,
            Math.max(1, Math.ceil(matching.length / PAGE)),
          );
          return (
            <>
              <div className="a-bar">
                <Chips
                  label="Show"
                  options={[
                    ["all", "All", all.length],
                    ...(Object.keys(STATES) as State[]).map(
                      (state) =>
                        [
                          state,
                          STATES[state].label,
                          all.filter((a) => stateOf(a) === state).length,
                        ] as const,
                    ),
                  ]}
                  value={shown}
                  onChange={(next) => {
                    setShown(next);
                    setCurrent(1);
                  }}
                />
                <div className="a-bar__end">
                  <Button onClick={() => setEditor({ announcement: null })}>
                    <Plus />
                    New announcement
                  </Button>
                </div>
              </div>
              {matching.length ? (
                <ul className="a-cards a-cards--wide">
                  {matching.slice((now - 1) * PAGE, now * PAGE).map((a) => (
                    <li key={a._id} className="a-card">
                      <div className="a-card__line">
                        <StateBadge state={stateOf(a)} />
                        <span>
                          {a.audience === "members"
                            ? "Members only"
                            : "Everyone"}
                        </span>
                      </div>
                      <div className="a-row__text">
                        <b className="t-h3">{a.title}</b>
                        <span className="line-clamp-3">{a.message}</span>
                      </div>
                      <p className="t-sm t-muted">{windowOf(a)}</p>
                      <p className="t-sm t-num t-muted flex flex-wrap items-center gap-x-4">
                        <span className="inline-flex items-center gap-1.5">
                          <Eye className="size-4" aria-hidden="true" />
                          Shown {(a.views ?? 0).toLocaleString("en")}
                        </span>
                        <span>
                          Closed {(a.closes ?? 0).toLocaleString("en")}
                        </span>
                      </p>
                      <div className="a-card__foot">
                        <Button
                          variant="outline"
                          disabled={!!busy}
                          onClick={() => setEditor({ announcement: a })}
                        >
                          <PencilLine />
                          Edit
                        </Button>
                        {/* over is over: only a new end brings it back */}
                        {stateOf(a) !== "ended" && (
                          <Button
                            variant="outline"
                            disabled={!!busy}
                            onClick={() => publish(a)}
                          >
                            {a.published ? <EyeOff /> : <Send />}
                            {a.published ? "Take down" : "Publish"}
                          </Button>
                        )}
                        <Button
                          variant="destructive"
                          size="icon"
                          className="!flex-none"
                          disabled={!!busy}
                          aria-label={`Delete ${a.title}`}
                          onClick={() => remove(a)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <AdminState
                  title={
                    shown === "all"
                      ? "No announcements yet"
                      : "Nothing in this list"
                  }
                  description="A published announcement opens in front of visitors when they come to the site."
                />
              )}
              <Pager
                page={now}
                pageSize={PAGE}
                total={matching.length}
                onPage={setCurrent}
              />
            </>
          );
        }}
      </Load>
      {editor && (
        <AnnouncementEditor
          announcement={editor.announcement}
          onClose={() => setEditor(null)}
          onSaved={(published) => {
            setEditor(null);
            void page.mutate();
            toast({
              title: published
                ? "Announcement published."
                : "Draft saved. Visitors do not see it yet.",
              variant: "success",
            });
          }}
        />
      )}
      <Ask question={question} onClose={() => setQuestion(null)} />
    </>
  );
}
