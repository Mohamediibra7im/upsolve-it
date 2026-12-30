"use client";

import type { ReactNode } from "react";
import { openFeedback } from "./openFeedback";

/** Reads as a link to the contact page, which has the same form, and opens it
 *  right here when it can. */
export default function FeedbackLink({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href="/contact"
      className={className}
      onClick={(e) => {
        e.preventDefault();
        openFeedback();
      }}
    >
      {children}
    </a>
  );
}
