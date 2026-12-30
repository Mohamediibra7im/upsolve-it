import type { ReactNode } from "react";
import FeedbackLink from "@/components/features/feedback/FeedbackLink";
import Contributors from "@/components/features/landing/Contributors";
import DocPage from "@/components/features/landing/DocPage";
import { fetchContributors } from "@/lib/contributors";
import { publicPageMetadata } from "@/lib/seo";

export const metadata = publicPageMetadata("/about");

// The list itself is kept for a day. An hour here means a page built while
// GitHub was unreachable gets its contributors back soon.
export const revalidate = 3600;

const REPO = "https://github.com/Mohamediibra7im/upsolve-it";

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="t-link">
      {children}
    </a>
  );
}

async function Thanks() {
  const people = await fetchContributors();
  return (
    <>
      <p>
        Thank you to the people who gave their time to make Upsolve It better.
      </p>
      {people ? (
        <Contributors people={people} />
      ) : (
        <p>
          The list did not load. You can see{" "}
          <Out href={`${REPO}/graphs/contributors`}>everyone on GitHub</Out>.
        </p>
      )}
    </>
  );
}

const SECTIONS = [
  {
    id: "why",
    title: "Why it exists",
    body: (
      <>
        <p>
          Most rating growth in competitive programming happens after the timer
          stops, when you go back to the problems you could not solve. That part
          is easy to skip.
        </p>
        <p>
          Upsolve It gives it a shape: timed problem sets built around your
          rating, one queue for everything you missed, and a record of the work
          you put in. It works with Codeforces and AtCoder.
        </p>
      </>
    ),
  },
  {
    id: "who",
    title: "Who builds it",
    body: (
      <p>
        Upsolve It is built under the{" "}
        <Out href="https://hnuicpc.tech">HNU - FCSIT ICPC Community</Out> by{" "}
        <Out href="https://mohamediibrahim.dev/">Mohamed Ibrahim</Out>, for the
        competitive programming community.
      </p>
    ),
  },
  {
    id: "contributors",
    title: "Contributors",
    body: <Thanks />,
  },
  {
    id: "free-and-open",
    title: "Free, and built in the open",
    body: (
      <p>
        Upsolve It is free to use. The code for the site and the API is public
        in one repository on GitHub:{" "}
        <Out href={REPO}>Mohamediibra7im/upsolve-it</Out>.
      </p>
    ),
  },
  {
    id: "report-a-bug",
    title: "Report a bug",
    body: (
      <p>
        <FeedbackLink className="t-link">Tell us right here</FeedbackLink>, or{" "}
        <Out href={`${REPO}/issues`}>open an issue on GitHub</Out>. Say what you
        did, what you expected and what happened instead. Ideas for improvements
        are welcome in the same places.
      </p>
    ),
  },
  {
    id: "contribute",
    title: "Contribute",
    body: (
      <p>
        Fork the repository, create a branch from{" "}
        <code className="t-num">main</code>, make your change and run the checks
        listed in the README. Then open a pull request against{" "}
        <code className="t-num">main</code>.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <DocPage
      path="/about"
      eyebrow="About"
      title="Made by people who love a good problem."
      sections={SECTIONS}
    />
  );
}
