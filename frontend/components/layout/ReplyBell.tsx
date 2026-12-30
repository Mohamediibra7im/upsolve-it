"use client";

import { Bell } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  firstLine,
  openReply,
  REPLY_KINDS,
  when,
} from "@/components/features/feedback/replies";
import { useReplies } from "@/hooks/social/useReplies";

/** The bell in the top bar: our answers to what this member wrote to us. */
export default function ReplyBell() {
  const { replies, unseen, failed, refresh } = useReplies();
  return (
    // an answer may have been corrected since it was loaded
    <DropdownMenu onOpenChange={(open) => open && void refresh()}>
      <DropdownMenuTrigger asChild>
        <button
          className="u-acct-trigger u-bell"
          aria-label={unseen ? `Replies: ${unseen} new` : "Replies"}
        >
          <Bell aria-hidden="true" />
          {unseen > 0 && (
            <span className="u-count" aria-hidden="true">
              {unseen > 9 ? "9+" : unseen}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={0}
        collisionPadding={12}
        className="u-acct u-replies"
      >
        <div className="u-replies__head">
          <b>Replies</b>
          {unseen > 0 && (
            <span className="u-badge u-badge--accent">{unseen} new</span>
          )}
        </div>
        {replies?.length ? (
          replies.map((r) => {
            const { label, Icon } = REPLY_KINDS[r.kind];
            return (
              <DropdownMenuItem
                key={r._id}
                className="u-replies__row"
                data-new={!r.seenAt || undefined}
                onSelect={() => openReply(r._id)}
              >
                <span className="u-replies__tile">
                  <Icon aria-hidden="true" />
                </span>
                <span className="u-replies__text">
                  <b>
                    {label}
                    {!r.seenAt && <span className="sr-only">, new</span>}
                  </b>
                  <span>{firstLine(r.reply)}</span>
                </span>
                <time dateTime={r.repliedAt}>{when(r.repliedAt)}</time>
              </DropdownMenuItem>
            );
          })
        ) : (
          <p className="u-replies__none">
            {failed
              ? "Did not load. Open it again."
              : replies
                ? "No replies yet."
                : "Loading…"}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
