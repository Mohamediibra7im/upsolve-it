import YearGrid, { type YearCell } from "@/components/shared/YearGrid";
import { Stat } from "@/components/ui/kit";
import type { ProfileLinks } from "@/types/User";
import { SITE_NAME } from "@/lib/seo";
import { publicPagePath } from "@/utils/profileLinks";
import ProfileHero from "./ProfileHero";
import { GuestCall, OwnerEditLink } from "./PublicProfileViewer";

/** Everything GET /api/public-profile/... returns. */
export type PublicProfile = {
  /** The judge `handle` was proven on. */
  judge: "codeforces" | "atcoder";
  handle: string;
  avatar: string;
  glyphAvatar?: string;
  displayName?: string;
  bio?: string;
  links?: Partial<ProfileLinks>;
  rating: number;
  maxRating: number;
  rank: string;
  organization: string | null;
  /** "YYYY-MM" */
  joined: string;
  stats: {
    sessions: number;
    solved: number;
    upsolved: number;
    /** Every problem that ever sat in the upsolve queue, solved or not. */
    upsolveTotal: number;
    waiting: number;
    currentStreak: number;
    longestStreak: number;
  };
  /** Problems solved per UTC day ("YYYY-MM-DD") over the past year. */
  activity: Record<string, number>;
};

const DAY_MS = 86_400_000;
const WEEKS = 53;
const plural = (n: number, word: string) =>
  `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

/** The past year in whole weeks (Sunday first), up to today. */
function yearCells(activity: Record<string, number>): YearCell[] {
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  const before = new Date(today).getUTCDay() + (WEEKS - 1) * 7;
  return Array.from({ length: before + 1 }, (_, i) => {
    const date = new Date(today - (before - i) * DAY_MS);
    const count = activity[date.toISOString().slice(0, 10)] ?? 0;
    return {
      week: Math.floor(i / 7),
      day: i % 7,
      count,
      title: `${date.toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" })}: ${count} solved`,
      month:
        date.getUTCDate() === 1 && i >= 7
          ? date.toLocaleDateString("en-US", {
              month: "short",
              timeZone: "UTC",
            })
          : undefined,
    };
  });
}

export default function PublicProfileView({
  profile,
}: {
  profile: PublicProfile;
}) {
  const { judge, handle, stats } = profile;
  const since = new Date(`${profile.joined}-01T00:00:00Z`).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );

  const upsolveRate = Math.round(
    (stats.upsolved / Math.max(stats.upsolveTotal, 1)) * 100,
  );

  const days = yearCells(profile.activity);
  const solvedThisYear = days.reduce((sum, d) => sum + d.count, 0);
  const activeDays = days.filter((d) => d.count > 0).length;
  const summary = `${plural(solvedThisYear, "problem")} solved on ${plural(activeDays, "day")} in the past 12 months`;

  return (
    <>
      <div className="wrap grid gap-6 pb-16 pt-10">
        <ProfileHero
          eyebrow={`On ${SITE_NAME} since ${since}`}
          person={{
            ...profile,
            username: handle,
            codeforcesHandle: judge === "codeforces" ? handle : undefined,
          }}
          actions={<OwnerEditLink path={publicPagePath(judge, handle)} />}
        />

        <section className="u-panel u-strip" aria-label="Practice totals">
          <Stat
            label="Training sessions"
            value={stats.sessions.toLocaleString("en-US")}
          />
          <Stat
            label="Solved in training"
            value={stats.solved.toLocaleString("en-US")}
          />
          <Stat
            label="Upsolve rate"
            value={stats.upsolveTotal > 0 ? upsolveRate : "-"}
            unit={stats.upsolveTotal > 0 ? "%" : undefined}
            sub={`${stats.upsolved.toLocaleString("en-US")} of ${plural(stats.upsolveTotal, "problem")} upsolved`}
          />
          <Stat
            label="Still waiting"
            value={stats.waiting.toLocaleString("en-US")}
            sub={
              stats.waiting === 0 ? "Queue is clear" : "in the upsolve queue"
            }
          />
          <Stat
            label="Current streak"
            value={stats.currentStreak}
            unit={stats.currentStreak === 1 ? "day" : "days"}
          />
          <Stat
            label="Longest streak"
            value={stats.longestStreak}
            unit={stats.longestStreak === 1 ? "day" : "days"}
          />
        </section>

        <section className="u-panel" aria-labelledby="activity-title">
          <div className="u-panel__head">
            <h2 id="activity-title" className="t-h2">
              Practice activity
            </h2>
            <span className="u-heat-legend" aria-hidden="true">
              Less
              {[0, 1, 2, 3, 4].map((level) => (
                <i key={level} style={{ background: `var(--heat-${level})` }} />
              ))}
              More
            </span>
          </div>
          <div className="act__year">
            <YearGrid
              label={`Practice activity by day: ${summary}`}
              cells={days}
            />
          </div>
          <div className="u-panel__foot">
            <span>{summary}</span>
            <span>One square is one day, in UTC.</span>
          </div>
        </section>
      </div>

      <GuestCall />
    </>
  );
}
