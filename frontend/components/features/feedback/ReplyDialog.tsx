"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import * as Dialog from "@radix-ui/react-dialog";
import { MessageSquarePlus, X } from "lucide-react";
import { DialogOverlay } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers/Toast";
import { useReplies, type FeedbackReply } from "@/hooks/social/useReplies";
import { useReturnFocus } from "@/hooks/useReturnFocus";
import { openFeedback } from "./openFeedback";
import { moment, onReply, openReply, REPLY_KINDS } from "./replies";

const loading = () => <p className="t-muted">Loading…</p>;
// only someone who opens a reply loads the renderer
const Markdown = dynamic(() => import("@/components/shared/Markdown"), {
  loading,
});

const LONG = 220;

/** What they wrote. A long one is folded, so that the answer is in sight. */
function Wrote({ reply }: { reply: FeedbackReply }) {
  const long =
    reply.message.length > LONG || reply.message.split("\n").length > 4;
  const [all, setAll] = useState(false);
  return (
    <div className="u-reply__wrote">
      <b>You wrote, {moment(reply.createdAt)}</b>
      <p data-folded={(long && !all) || undefined}>{reply.message}</p>
      {long && (
        <button type="button" className="t-link" onClick={() => setAll(!all)}>
          {all ? "Show less" : "Show all"}
        </button>
      )}
    </div>
  );
}

/** Our answer over whatever page the member is on, and the word that one
 *  arrived. Mounted once, in the layout. */
export default function ReplyDialog() {
  const { replies, failed, refresh, markSeen } = useReplies();
  const { toast } = useToast();
  const [id, setId] = useState<string | null>(null);
  const returnFocus = useReturnFocus();
  // apart from the id, which keeps the reply drawn while the dialog fades out
  const [open, setOpen] = useState(false);
  const reply = replies?.find((r) => r._id === id);

  useEffect(
    () =>
      onReply("open", (chosen) => {
        setId(chosen);
        setOpen(true);
      }),
    [],
  );
  useEffect(
    () =>
      onReply("arrived", (arrived) =>
        toast({
          title: "We answered you",
          description: "About something you wrote to us.",
          durationMs: 10_000,
          action: { label: "Read it", run: () => openReply(arrived) },
        }),
      ),
    [toast],
  );

  const fresh = open && !!reply && !reply.seenAt;
  useEffect(() => {
    if (id && fresh) void markSeen(id);
    // markSeen is new on every render; the reply is what matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, fresh]);

  const close = () => setOpen(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <DialogOverlay />
        <Dialog.Content
          {...returnFocus}
          className="u-reply"
          aria-describedby={undefined}
        >
          <div className="u-reply__head">
            <div className="min-w-0">
              <Dialog.Title>We answered you</Dialog.Title>
              {reply && (
                <p>
                  {REPLY_KINDS[reply.kind].label}, answered{" "}
                  {moment(reply.repliedAt)}
                </p>
              )}
            </div>
            <Dialog.Close aria-label="Close" className="u-reply__close">
              <X aria-hidden="true" />
            </Dialog.Close>
          </div>
          {reply ? (
            <>
              {/* scrolls by itself, so it must be reachable by keyboard */}
              <div
                className="u-reply__body"
                tabIndex={0}
                role="group"
                aria-label="The reply"
                onClick={(e) => {
                  // a link to another page of ours: do not stay in front of it
                  if ((e.target as Element).closest("a:not([target])")) close();
                }}
              >
                <Wrote key={reply._id} reply={reply} />
                <Markdown>{reply.reply}</Markdown>
              </div>
              <div className="u-reply__foot">
                <Button
                  variant="outline"
                  onClick={() => {
                    close();
                    openFeedback();
                  }}
                >
                  <MessageSquarePlus aria-hidden="true" />
                  Write to us again
                </Button>
              </div>
            </>
          ) : (
            <div className="u-reply__body">
              {failed ? (
                <>
                  <p role="alert">The reply did not load.</p>
                  <Button variant="outline" onClick={() => void refresh()}>
                    Try again
                  </Button>
                </>
              ) : replies ? (
                <p>This reply is no longer here.</p>
              ) : (
                loading()
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
