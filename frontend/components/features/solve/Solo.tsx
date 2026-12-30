import type { ReactNode } from "react";
import Link from "next/link";
import "./workspace.css";
import { BrandMark } from "@/components/layout/Brand";
import { cn } from "@/lib/utils";

/** The workspace's panels, empty: while it loads, and behind the card that
 *  tells a visitor what an account opens. */
export function Panels({ className }: { className?: string }) {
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

/** The start of the bar on a page that is the workspace and nothing else:
 *  the way home, and the page's name. Badges about it go in `children`. */
export function SoloLead({
  eyebrow,
  title,
  children,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <Link href="/" aria-label="Upsolve It home">
        <BrandMark className="size-8" />
      </Link>
      <span className="grid gap-0.5">
        <span className="t-eyebrow !text-[11px] !leading-[14px]">
          {eyebrow}
        </span>
        <h1 className="font-heading text-xl font-bold uppercase leading-5">
          {title}
        </h1>
      </span>
      {children}
    </>
  );
}
