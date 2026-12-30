"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_LINKS, areaHref, areaOf } from "./areas";

/** The five areas at the foot of a screen too narrow for them in the bar. */
export function AdminDock() {
  const pathname = usePathname() ?? "";
  return (
    <nav aria-label="Admin areas" className="a-dock">
      {ADMIN_LINKS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={areaHref(pathname) === href ? "page" : undefined}
        >
          <Icon aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** An admin page's heading: the area, with the area's pages beside it. */
export function AdminHead({
  title,
  asTyped,
  children,
}: {
  /** Says something else than the area's name, and takes the tabs away. */
  title?: ReactNode;
  /** A person's name keeps its own letters. */
  asTyped?: boolean;
  /** Stands where the tabs would. */
  children?: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const area = areaOf(pathname);
  return (
    <header className="a-head">
      <h1 className={asTyped ? "!normal-case" : undefined}>
        {title ?? area.label}
      </h1>
      {title ? (
        children
      ) : (
        <nav aria-label={`${area.label} pages`} className="a-tabs">
          {area.pages.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
