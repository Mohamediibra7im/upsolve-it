"use client";

import { useEffect, useState } from "react";
import {
  CalendarClock,
  CircleOff,
  MoreHorizontal,
  PencilLine,
  Plus,
  Radio,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHead } from "@/components/ui/kit";
import { useToast } from "@/components/providers/Toast";
import {
  useAdminAnnouncements,
  saveAnnouncement,
  deleteAnnouncement,
} from "@/hooks/admin/useAdminAnnouncements";
import type { Announcement } from "@/types/Announcement";
import { AdminPager } from "./AdminPager";
import { AdminState, AdminRetry } from "./AdminState";
import { AnnouncementEditor } from "./AnnouncementEditor";

const when = (iso: string) =>
  new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

type State = "draft" | "ended" | "scheduled" | "live";
/** Where an announcement stands right now. */
const stateOf = ({ published, startsAt, endsAt }: Announcement): State => {
  const now = Date.now();
  if (!published) return "draft";
  if (endsAt && Date.parse(endsAt) <= now) return "ended";
  if (startsAt && Date.parse(startsAt) > now) return "scheduled";
  return "live";
};
const TABS: [State | "all", string][] = [
  ["all", "All"],
  ["live", "Live"],
  ["scheduled", "Scheduled"],
  ["draft", "Drafts"],
  ["ended", "Ended"],
];

/** The state as a badge. It never comes as colour alone. */
function StateBadge({ announcement }: { announcement: Announcement }) {
  const state = stateOf(announcement);
  if (state === "draft")
    return (
      <Badge variant="line">
        <PencilLine />
        Draft
      </Badge>
    );
  if (state === "ended")
    return (
      <Badge>
        <CircleOff />
        Ended
      </Badge>
    );
  if (state === "scheduled")
    return (
      <Badge variant="pending">
        <CalendarClock />
        Scheduled
      </Badge>
    );
  return (
    <Badge variant="solved">
      <Radio />
      Live
    </Badge>
  );
}

export default function AdminAnnouncements() {
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<State | "all">("all");
  const [pageSize, setPageSize] = useState(20);
  // null: closed. { announcement: null }: writing a new one.
  const [editor, setEditor] = useState<{
    announcement: Announcement | null;
  } | null>(null);
  const [deleting, setDeleting] = useState<Announcement | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { toast } = useToast();
  // ponytail: the newest 100 (the API's most), tabbed and paged here; page
  // on the server once there are more than that
  const {
    announcements: all,
    isLoading,
    isError,
    mutate,
  } = useAdminAnnouncements(100, 0);
  const inTab = all.filter((a) => tab === "all" || stateOf(a) === tab);
  const total = inTab.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const announcements = inTab.slice((page - 1) * pageSize, page * pageSize);
  // deleting the last row of the last page steps back a page
  useEffect(() => {
    if (!isLoading && page > totalPages) setPage(totalPages);
  }, [isLoading, page, totalPages]);

  /** Runs one change on a row, then reloads the list and says what happened. */
  const change = async (
    announcement: Announcement,
    run: () => Promise<void>,
    done: string,
  ) => {
    setBusyId(announcement._id);
    try {
      await run();
      await mutate();
      toast({ title: done, variant: "success" });
    } catch (error) {
      toast({
        title: "The announcement did not change.",
        description:
          error instanceof Error ? error.message : "Try again in a minute.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const togglePublished = (a: Announcement) =>
    change(
      a,
      () =>
        saveAnnouncement(
          {
            title: a.title,
            message: a.message,
            actionLabel: a.actionLabel,
            actionUrl: a.actionUrl,
            audience: a.audience,
            startsAt: a.startsAt,
            endsAt: a.endsAt,
            published: !a.published,
          },
          a._id,
        ),
      a.published ? "Announcement unpublished." : "Announcement published.",
    );

  const confirmDelete = () => {
    if (!deleting) return;
    setDeleting(null);
    void change(
      deleting,
      () => deleteAnnouncement(deleting._id),
      "Announcement deleted.",
    );
  };

  const count = (value: number) => (isLoading ? "–" : value.toLocaleString());

  return (
    <>
      <PageHead
        stats={[
          {
            label: "Live now",
            value: count(all.filter((a) => stateOf(a) === "live").length),
          },
          {
            label: "Times shown",
            value: count(all.reduce((sum, a) => sum + (a.views ?? 0), 0)),
          },
          {
            label: "Times closed",
            value: count(all.reduce((sum, a) => sum + (a.closes ?? 0), 0)),
          },
        ]}
        title="Announcements"
        description="Every live announcement opens in a pop-up when someone visits, newest first. Shown counts each time the pop-up showed it."
      >
        <Button onClick={() => setEditor({ announcement: null })}>
          <Plus />
          New announcement
        </Button>
      </PageHead>

      <section aria-label="Announcements">
        <div
          role="tablist"
          aria-label="State"
          className="u-tabs overflow-y-hidden"
        >
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                setPage(1);
              }}
            >
              {label}{" "}
              <span className="t-num t-muted">
                {key === "all"
                  ? all.length
                  : all.filter((a) => stateOf(a) === key).length}
              </span>
            </button>
          ))}
        </div>

        {isLoading ? (
          <AdminState tone="loading" title="Loading announcements…" />
        ) : isError ? (
          <AdminState
            tone="error"
            title="The announcements did not load"
            description="The server did not answer. Try again in a minute."
            action={<AdminRetry onRetry={() => mutate()} />}
            className="border-0"
          />
        ) : announcements.length === 0 ? (
          <AdminState
            title={
              tab === "all" ? "No announcements yet" : "Nothing in this tab"
            }
            description={
              tab === "all"
                ? "Write one with New announcement. Published, it greets visitors when they open the site."
                : "Pick another tab to see the rest."
            }
            className="border-0"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="u-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th className="hidden lg:table-cell">Audience</th>
                  <th>Window</th>
                  <th>State</th>
                  <th className="num">Shown</th>
                  <th className="num">Closed</th>
                  <th className="hidden xl:table-cell">Updated</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {announcements.map((a) => (
                  <tr key={a._id}>
                    <td className="min-w-48 max-w-sm">
                      <b className="block truncate" title={a.title}>
                        {a.title}
                      </b>
                      <span className="t-sm t-muted block truncate">
                        {a.message}
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap lg:table-cell">
                      {a.audience === "members" ? "Members only" : "Everyone"}
                    </td>
                    <td className="t-num t-sm whitespace-nowrap text-ink-muted">
                      {/* two short lines instead of one wide one */}
                      {a.startsAt ? when(a.startsAt) : "On publish"}
                      <br />
                      to {a.endsAt ? when(a.endsAt) : "No end"}
                    </td>
                    <td>
                      <StateBadge announcement={a} />
                    </td>
                    <td className="num">{a.views ?? 0}</td>
                    <td className="num">{a.closes ?? 0}</td>
                    <td className="t-num hidden whitespace-nowrap text-ink-muted xl:table-cell">
                      {when(a.updatedAt)}
                    </td>
                    <td className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            size="icon"
                            variant="outline"
                            className="u-btn--sm"
                            disabled={!!busyId}
                            aria-label={`Actions for ${a.title}`}
                          >
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onSelect={() => setEditor({ announcement: a })}
                          >
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => void togglePublished(a)}
                          >
                            {a.published ? "Unpublish" : "Publish"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-failed"
                            onSelect={() => setDeleting(a)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPager
          page={page}
          totalPages={totalPages}
          pageSize={pageSize}
          disabled={isLoading}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </section>

      {editor && (
        <AnnouncementEditor
          announcement={editor.announcement}
          onClose={() => setEditor(null)}
          onSaved={(published) => {
            setEditor(null);
            void mutate();
            toast({
              title: published
                ? "Announcement published."
                : "Draft saved. Visitors do not see it yet.",
              variant: "success",
            });
          }}
        />
      )}

      <Dialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <DialogContent className="sm:max-w-md">
          {deleting && (
            <>
              <DialogHeader>
                <DialogTitle>Delete this announcement?</DialogTitle>
                <DialogDescription asChild>
                  <div className="grid gap-3 text-left">
                    <p className="t-muted">
                      It is removed for good and visitors stop seeing it. To
                      hide it and keep the text, unpublish it instead.
                    </p>
                    <div className="u-panel u-panel--sunk px-4 py-3 text-ink">
                      <b className="block truncate">{deleting.title}</b>
                    </div>
                  </div>
                </DialogDescription>
              </DialogHeader>
              <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setDeleting(null)}>
                  Keep it
                </Button>
                <Button variant="destructive" onClick={confirmDelete}>
                  Delete announcement
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
