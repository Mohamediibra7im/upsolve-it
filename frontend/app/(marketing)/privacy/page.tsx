import type { ReactNode } from "react";
import Link from "next/link";
import DocPage from "@/components/features/landing/DocPage";
import { publicPageMetadata } from "@/lib/seo";

export const metadata = publicPageMetadata("/privacy");

const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="grid list-disc gap-2 pl-5 marker:text-ink-faint">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);
const B = ({ children }: { children: ReactNode }) => (
  <b className="font-semibold text-ink">{children}</b>
);
const contact = (
  <Link href="/contact" className="t-link">
    contact page
  </Link>
);

/* Keep this in step with what the code does: the user schema, the cookies set
   in the auth controller, the reminder service and the script tags in
   app/layout.tsx. */
const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: "the-short-version",
    title: "The short version",
    body: (
      <>
        <p>
          Upsolve It keeps what it needs to run your training: your account,
          your sessions, your upsolve queue and the profile you choose to write.
          It reads public data from Codeforces and AtCoder by your handle. It
          never asks for your password on either of them.
        </p>
        <p>
          Nothing here is sold, and nothing is used for advertising. Your
          profile is private until you make it public.
        </p>
      </>
    ),
  },
  {
    id: "what-we-store",
    title: "What we store",
    body: (
      <List
        items={[
          <>
            <B>Your account.</B> A username, your email address and a password
            you choose for this site. An account made before sign-up asked for
            an email may have none until you add one. While you change your
            email, the new address is kept beside the old one until you confirm
            it or cancel. The password is stored only as a one-way hash, so
            nobody, including us, can read it.
          </>,
          <>
            <B>Your judge handles.</B> Your Codeforces handle, your AtCoder
            username, or both, and whether you have proved each one is yours.
          </>,
          <>
            <B>Your Codeforces profile.</B> Rating, rank, best rating,
            organization and profile picture, as Codeforces publishes them.
          </>,
          <>
            <B>Your training.</B> Every session you run here: the problems, the
            times, what you solved, the daily problems you solved, your streaks
            and the statistics built from them. An AtCoder problem you mark as
            solved yourself is kept for two days.
          </>,
          <>
            <B>Your upsolve queue.</B> The problems you missed in sessions and
            in recent contests, whether you have solved them since, the notes
            you write on them, and the ones you removed so they are not added
            again.
          </>,
          <>
            <B>What you write about yourself.</B> A display name, a short bio,
            links to your other profiles and the avatar you pick. All of it is
            optional.
          </>,
          <>
            <B>Your friends.</B> The requests you send and receive, and who you
            are friends with.
          </>,
          <>
            <B>Your rooms.</B> When you train in a room: who joined, when each
            person last had it open, and what they tried and solved there. A
            room is deleted two days after it was opened. The session you ran in
            it stays in your training history.
          </>,
          <>
            <B>When you were last online.</B> Whether you are online right now
            is not stored.
          </>,
          <>
            <B>Your sign-ins.</B> For each browser you sign in from: a hashed
            session token, the IP address and a short description of the
            browser. Each one is removed when it expires, seven days after its
            last use. The audit log also keeps each sign-in, and each wrong
            password on your account, with the IP address it came from. What was
            typed is never kept.
          </>,
          <>
            <B>What you write to us.</B> The message, the page you sent it from,
            and your account or the email address you leave. If we answer you on
            the site: our reply, and when you opened it.
          </>,
        ]}
      />
    ),
  },
  {
    id: "codeforces",
    title: "What comes from Codeforces and AtCoder",
    body: (
      <>
        <p>
          We ask the public Codeforces API about your handle: your profile, the
          contests you took part in and your submissions. That is how sessions
          know a problem is solved and how missed contest problems reach your
          queue. For an AtCoder username we read your public submissions in the
          same way.
        </p>
        <p>
          To prove a handle is yours, you place a short code for a moment in the
          First name field of your Codeforces profile, or the Affiliation field
          of your AtCoder profile. We read that field once, then you can change
          it back. We never see or store your password on either judge.
        </p>
      </>
    ),
  },
  {
    id: "who-can-see-it",
    title: "Who can see it",
    body: (
      <List
        items={[
          <>
            <B>You.</B> Everything above, in your dashboard, statistics and
            settings.
          </>,
          <>
            <B>Your friends.</B> Your handle, rating, avatar, a summary of your
            training, the queue problems you both still owe, and whether you are
            online or when you last were.
          </>,
          <>
            <B>People in a room with you.</B> Your display name or username,
            your Codeforces handle, avatar, rating and what you solved in that
            room.
          </>,
          <>
            <B>Everyone, only if you say so.</B> A public profile is off until
            you switch it on in Settings, and it needs a verified Codeforces or
            AtCoder handle, which is also its address. It shows that handle,
            your Codeforces rating if that handle is the verified one, the name,
            bio and links you wrote, your training totals and your activity.
            Switch it off and the page is gone.
          </>,
          <>
            <B>Administrators.</B> The people who run the site can see accounts,
            with the account email, when it was last online, where it is signed
            in and what the audit log says about it, and their sessions and
            statistics to keep the service working. Their own actions are
            recorded in an audit log. They cannot see your password.
          </>,
        ]}
      />
    ),
  },
  {
    id: "email",
    title: "Email",
    body: (
      <>
        <p>
          We send three kinds of email to your account address: the code that
          confirms the address, the code that resets your password when you ask
          for one, and the weekly reminder if you turn it on. You can also log
          in with the address. You can change it in Settings with your password:
          the new address gets a code, and the old one gets one notice that it
          was replaced. Each code works for ten minutes and is stored only as a
          one-way hash.
        </p>
        <p>
          The reminder is off until you switch it on. You get at most one
          message a week listing what is still waiting in your queue, and
          nothing is sent when the queue is clear. Every reminder has a link
          that turns it off, and you can also turn it off from the upsolve page
          or in Settings. The address is used for nothing else.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and your browser",
    body: (
      <>
        <p>
          Two cookies keep you signed in: a short one that lasts fifteen minutes
          and a longer one that renews it for seven days. Scripts on the page
          cannot read either of them. There are no advertising or tracking
          cookies.
        </p>
        <p>
          Your browser also keeps a few things on your own device so the site
          feels quick: a copy of your profile, the session you are in the middle
          of, the code you write in the workspace, and small choices such as the
          light or dark theme and an announcement you closed. Signing out
          removes the copy of your profile; clearing your browser data removes
          the rest.
        </p>
      </>
    ),
  },
  {
    id: "analytics-and-logs",
    title: "Analytics and logs",
    body: (
      <>
        <p>
          We count visits with Cloudflare Web Analytics. It sets no cookies and
          does not follow you across sites; it tells us which pages are read and
          how fast they load.
        </p>
        <p>
          Our servers keep technical logs of requests (the address asked for,
          the result and the browser description) to find faults and stop abuse.
        </p>
      </>
    ),
  },
  {
    id: "services-we-rely-on",
    title: "Services we rely on",
    body: (
      <>
        <p>
          The site and the API run on a server we manage ourselves. These
          services handle data for us, and only to run the site:
        </p>
        <List
          items={[
            <>
              <B>MongoDB</B> is the database that holds what is listed above.
            </>,
            <>
              <B>Codeforces</B> answers our questions about your handle, and its
              problem pages are read to show a problem inside a session.
            </>,
            <>
              <B>AtCoder</B> and <B>AtCoder Problems</B> do the same for an
              AtCoder username you saved and for AtCoder problems.
            </>,
            <>
              <B>OnlineCompiler</B> runs your code when you press Run. The code
              and the input it runs on are sent to it, and it keeps them under
              its own privacy policy, so leave passwords and keys out of code
              you run. Nothing is sent until you press Run.
            </>,
            <>
              <B>Cloudflare</B> provides the visit counts.
            </>,
            <>
              <B>Gmail</B> delivers our emails.
            </>,
          ]}
        />
        <p>We do not sell your data or share it with advertisers.</p>
      </>
    ),
  },
  {
    id: "your-choices",
    title: "Your choices",
    body: (
      <>
        <List
          items={[
            "Edit or clear your display name, bio, links and avatar in Settings.",
            "Change your account email, with your password and a code sent to the new address.",
            "Switch your public profile on or off at any time.",
            "Turn the weekly reminder off at any time. Your account email stays, because you log in and reset your password with it.",
            "Delete a session from your history, or remove a problem from your queue.",
            "Remove a friend, or decline a request.",
            "Sign out, which ends that browser’s session.",
          ]}
        />
        <p>
          You can delete your account in Settings, under Session, with your
          username and password. That removes your account, sessions, upsolve
          queue, daily solves, friends, sign-ins and profile at once, and it
          cannot be undone.
        </p>
        <p>
          Two things stay after that. The audit log keeps its lines about the
          account (sign-ins with their IP address, friend requests and the
          deletion itself), so abuse can still be looked into; each line is
          deleted a year after it was written at the latest. And a room you
          trained in keeps your line, named &ldquo;Deleted account&rdquo;, until
          the room is removed two days after it opened.
        </p>
        <p>To ask what we hold about you, write to us through the {contact}.</p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        When the site starts storing something new, this page changes with it
        and the date at the top moves. Questions about any of it are welcome on
        the {contact}.
      </p>
    ),
  },
];

export default function Page() {
  return (
    <DocPage
      path="/privacy"
      eyebrow="Privacy policy · Last updated December 2026"
      title="Your privacy matters."
      lead="What Upsolve It stores about you, where it comes from, who can see it, and what you can change or remove."
      sections={SECTIONS}
    />
  );
}
