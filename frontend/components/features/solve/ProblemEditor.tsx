"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, RefreshCw, X } from "lucide-react";
import "./workspace.css";
import { VisitorCard } from "./SolveLink";
import { BrandMark } from "@/components/layout/Brand";
import NavBar from "@/components/layout/NavBar";
import { useToast } from "@/components/providers/Toast";
import { Badge } from "@/components/ui/badge";
import { useUser } from "@/hooks/auth";
import { JUDGE_NAME, problemId, type CatalogProblem } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import getTrainingSubmissionStatus, {
  type SubmissionStatus,
} from "@/services/codeforces/getTrainingSubmissionStatus";
import type { TrainingProblem } from "@/types/TrainingProblem";

/** The workspace's panels, empty: while it loads, and behind the card that
 *  tells a visitor what an account opens. */
function Panels({ className }: { className?: string }) {
  return (
    <div className={cn("sw", className)} aria-hidden="true">
      <div className="u-panel h-[54px]" />
      <div className="sw-grid">
        <div className="u-panel sw-panel">
          <div className="sw-head" />
          <div className="sw-body">
            <div className="sw-skel">
              <i />
              <i />
              <i />
            </div>
          </div>
        </div>
        <div className="sw-col">
          <div className="u-panel sw-panel sw-panel--code">
            <div className="sw-head" />
          </div>
          <div className="u-panel sw-panel">
            <div className="sw-head" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Only in the browser: the editor opens on the draft this device kept.
const Workspace = dynamic(() => import("./Workspace"), {
  ssr: false,
  loading: () => <Panels />,
});

const noop = () => {};

/**
 * One problem of the catalogue in the solve workspace, with nothing else on
 * screen. Reading a statement and running code need an account, so a visitor
 * gets the way in instead: the workspace's requests would only be refused.
 */
export default function ProblemEditor({
  problem,
  back,
}: {
  problem: CatalogProblem;
  /** The list this problem was opened from. */
  back: string;
}) {
  const { user, isLoading } = useUser();
  const { toast } = useToast();
  const [status, setStatus] = useState<SubmissionStatus>();
  const [checking, setChecking] = useState(false);
  const judge = JUDGE_NAME[problem.judge];
  const id = `${judge} ${problemId(problem)}`;

  if (isLoading)
    return (
      <main
        id="main-content"
        className="sw-solo"
        role="status"
        aria-label="Loading the editor"
      >
        <Panels />
      </main>
    );

  if (!user)
    return (
      <>
        <NavBar />
        <main
          id="main-content"
          className="relative grid min-h-[calc(100dvh-4rem)] place-items-center overflow-hidden px-4 py-10"
        >
          <Panels className="absolute inset-x-4 top-4 opacity-30 lg:inset-x-12" />
          <section className="relative grid w-full max-w-[560px] gap-[18px] rounded-lg border border-line-strong bg-surface p-6 sm:p-9">
            <VisitorCard problem={problem} />
          </section>
        </main>
      </>
    );

  const connected =
    problem.judge === "atcoder" ? user.links?.atcoder : user.codeforcesHandle;
  const solving: TrainingProblem = {
    ...problem,
    rating: problem.rating ?? 0,
    problemsetName: "",
    type: "PROGRAMMING",
    points: 0,
    solvedTime: null,
  };

  const check = async () => {
    if (!connected)
      return toast({
        title: `Your ${judge} handle is not connected.`,
        description: `Add it in Settings, then your ${judge} results show here.`,
      });
    setChecking(true);
    const res = await getTrainingSubmissionStatus(user, [solving], 0);
    setChecking(false);
    if (!res.success)
      return toast({
        title: "Could not check.",
        description: res.error,
        variant: "destructive",
      });
    const [found] = res.data;
    setStatus(found);
    if (found.status === "AC")
      toast({
        title: "Accepted.",
        description: `${judge} has your solution to ${problem.name}.`,
        variant: "success",
      });
    else if (found.status === "none")
      toast({
        title: "No submission found yet.",
        description:
          problem.judge === "atcoder"
            ? "An AtCoder result reaches us later, sometimes after ten minutes or more."
            : `Submit your code on ${judge} first, then check again.`,
      });
  };

  return (
    <main id="main-content" className="sw-solo">
      <Workspace
        title="Practice"
        lead={
          <>
            <Link href="/" aria-label="Upsolve It home">
              <BrandMark className="size-8" />
            </Link>
            <span className="grid gap-0.5">
              <span className="t-eyebrow !text-[11px] !leading-[14px]">
                {id}
              </span>
              <h1 className="font-heading text-xl font-bold uppercase leading-5">
                Practice
              </h1>
            </span>
            {status?.status === "AC" && (
              <Badge variant="solved">
                <Check aria-hidden="true" />
                Solved
              </Badge>
            )}
            {status?.status === "WA" && (
              <Badge variant="failed">
                <X aria-hidden="true" />
                Not accepted
              </Badge>
            )}
            {status?.status === "TESTING" && (
              <Badge variant="pending">Being judged</Badge>
            )}
          </>
        }
        problems={[solving]}
        statuses={status ? [status] : []}
        hideDetails={false}
        onProblemOpen={noop}
        afterSubmit="Come back here and press “Check my result”."
        session={
          <>
            <button
              type="button"
              className="u-btn u-btn--sm"
              disabled={checking}
              onClick={() => void check()}
            >
              <RefreshCw
                className={cn(checking && "animate-spin")}
                aria-hidden="true"
              />
              {checking ? "Checking…" : "Check my result"}
            </button>
            <Link href={back} className="u-btn u-btn--sm">
              <X aria-hidden="true" />
              Leave
            </Link>
          </>
        }
      />
    </main>
  );
}
