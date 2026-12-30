import type { ReactNode } from "react";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const Heading = ({ children }: { children?: ReactNode }) => <h3>{children}</h3>;
const isOurs = (href?: string) => !!href && /^\/(?![/\\])/.test(href);

const parts = (newTab: boolean): Components => ({
  h1: Heading,
  h2: Heading,
  a: ({ href, children }) =>
    isOurs(href) && !newTab ? (
      <Link href={href!} className="t-link">
        {children}
      </Link>
    ) : (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="t-link"
      >
        {children}
      </a>
    ),
});
const HERE = parts(false);
const NEW_TAB = parts(true);

/**
 * Markdown in the site's own type. No pictures, and HTML in it stays plain
 * letters. react-markdown empties a link that is not http(s), mailto or a path.
 */
export default function Markdown({
  children,
  newTab = false,
}: {
  children: string;
  /** Every link opens a new tab: for a preview beside unsent writing. */
  newTab?: boolean;
}) {
  return (
    <div className="u-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={["img"]}
        components={newTab ? NEW_TAB : HERE}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
