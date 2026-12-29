"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ListChecks, ListPlus, Loader2 } from "lucide-react";
import { useToast } from "@/components/providers/Toast";
import { useUser } from "@/hooks/auth";
import useUpsolvedProblems from "@/hooks/data/useUpsolvedProblems";
import type { CatalogProblem } from "@/lib/catalog";
import { problemId } from "@/types/UpsolveProblem";

// an icon beside the others from 1024px; below that the row gives it words
const LOOK =
  "u-btn u-btn--sm max-lg:h-10 max-lg:flex-auto max-lg:px-2 max-[374px]:px-1 max-[374px]:[&_svg]:hidden lg:w-8 lg:px-0";

/**
 * Puts a problem of the list in the member's upsolve queue by its own link. A
 * problem that is there already links to the queue instead. The queue is read
 * once: every row shares the hook's one request. A visitor sees nothing.
 */
export default function QueueButton({ problem }: { problem: CatalogProblem }) {
  const { user } = useUser();
  const { upsolvedProblems, isLoading, addByUrl } = useUpsolvedProblems();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  // The link takes the pressed button's place, and its focus with it, unless
  // the focus went elsewhere while the problem was being added.
  const pressed = useRef(false);
  if (!user) return null;

  const id = problemId(problem);
  if (upsolvedProblems.some((p) => problemId(p) === id))
    return (
      <Link
        ref={(link) => {
          if (
            link &&
            pressed.current &&
            document.activeElement === document.body
          )
            link.focus();
          pressed.current = false;
        }}
        href="/upsolve"
        prefetch={false}
        aria-label={`In your queue: ${problem.name}`}
        title="In your queue"
        // a state, not an action: filled where the buttons are outlined
        className={`${LOOK} border-transparent bg-surface-sunk group-hover/row:bg-line`}
      >
        <ListChecks aria-hidden="true" />
        <span className="lg:hidden">In your queue</span>
      </Link>
    );

  const add = async () => {
    setBusy(true);
    pressed.current = true;
    try {
      await addByUrl(problem.url);
      toast({
        title: "Added to your queue",
        description: problem.name,
        variant: "success",
      });
    } catch (err) {
      pressed.current = false;
      toast({
        title: `${problem.name} was not added`,
        description:
          err instanceof Error && err.message
            ? err.message
            : "Try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={add}
      disabled={busy || isLoading}
      aria-label={`Add to queue: ${problem.name}`}
      title="Add to queue"
      className={LOOK}
    >
      {busy ? (
        <Loader2
          className="animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : (
        <ListPlus aria-hidden="true" />
      )}
      <span className="lg:hidden">{busy ? "Adding…" : "Add to queue"}</span>
    </button>
  );
}
