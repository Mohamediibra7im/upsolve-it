"use client";

import { useRef, useState, type ElementType, type ReactNode } from "react";
import Link from "next/link";
import { Description, Title } from "@radix-ui/react-dialog";
import { ArrowUpRight, UserPlus } from "lucide-react";
import BrandIcon from "@/components/shared/BrandIcon";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useUser } from "@/hooks/auth";
import { JUDGE_NAME, problemId, type CatalogProblem } from "@/lib/catalog";

/** What a visitor gets instead of the editor. The heading and the text are
 *  the page's own, or the parts a dialog is named by. */
export function VisitorCard({
  problem,
  heading: Heading = "h1",
  text: Text = "p",
}: {
  problem: CatalogProblem;
  heading?: ElementType;
  text?: ElementType;
}) {
  const judge = JUDGE_NAME[problem.judge];
  return (
    <>
      <p className="t-eyebrow">
        {judge} {problemId(problem)}
        {problem.rating && ` · ${problem.rating}`}
      </p>
      <Heading className="t-d2 min-w-0 break-words sm:text-[48px]">
        {problem.name}
      </Heading>
      <Text className="t-muted">
        Read it, write your code and run it on the samples right here. You need
        a free account for that.
      </Text>
      <div className="flex flex-wrap gap-2.5">
        <Link href="/signup" className="u-btn u-btn--primary">
          <UserPlus aria-hidden="true" />
          Create an account
        </Link>
        <Link href="/login" className="u-btn">
          Log in
        </Link>
      </div>
      <a
        href={problem.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 border-t border-line pt-4 font-semibold hover:underline"
      >
        <BrandIcon name={problem.judge} />
        Or open it on {judge}
        <ArrowUpRight className="size-4" aria-hidden="true" />
      </a>
    </>
  );
}

/** A link to a problem's editor. A visitor stays on the page they are on and
 *  gets the way in as a dialog; a new tab still opens the problem's page. */
export default function SolveLink({
  problem,
  href,
  className,
  children,
  "aria-label": label,
}: {
  problem: CatalogProblem;
  href: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  const { user, isLoading } = useUser();
  const [open, setOpen] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  return (
    <>
      <Link
        ref={link}
        href={href}
        prefetch={false}
        aria-label={label}
        className={className}
        onClick={(e) => {
          if (user || isLoading) return;
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </Link>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-w-[560px] gap-[18px] border-line-strong bg-surface sm:p-9"
          onCloseAutoFocus={() => link.current?.focus()}
        >
          <VisitorCard problem={problem} heading={Title} text={Description} />
        </DialogContent>
      </Dialog>
    </>
  );
}
