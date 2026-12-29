import type { ReactNode } from "react";
import { ArrowUpRight, Globe } from "lucide-react";
import { Bar, Rank } from "@/components/ui/kit";
import BrandIcon from "@/components/shared/BrandIcon";
import UserAvatar from "@/components/shared/UserAvatar";
import type { ProfileLinks } from "@/types/User";
import { cn } from "@/lib/utils";
import { profileLinkList } from "@/utils/profileLinks";
import { RANKS, nextRank, rankName } from "@/utils/rank";

/** The top of a profile, private or public: who this is on the left, where
 *  their Codeforces rating stands on the volt block on the right. Someone
 *  known by AtCoder alone has no rating to show, so their name fills the row. */
export default function ProfileHero({
  eyebrow,
  person,
  badges,
  actions,
  note,
}: {
  eyebrow: ReactNode;
  person: {
    /** Missing for someone known by AtCoder alone. */
    codeforcesHandle?: string;
    username?: string;
    displayName?: string;
    bio?: string;
    links?: Partial<ProfileLinks> | null;
    avatar?: string | null;
    glyphAvatar?: string | null;
    rating?: number;
    maxRating?: number;
    organization?: string | null;
  };
  /** Verified, Admin and the like, after the rank. */
  badges?: ReactNode;
  /** Buttons for the viewer, after the links. */
  actions?: ReactNode;
  /** One quiet line under the links. */
  note?: ReactNode;
}) {
  // An account with AtCoder alone is known by its own username.
  const handle = person.codeforcesHandle ?? person.username;
  const name = person.displayName?.trim();
  const rating = person.rating && person.rating > 0 ? person.rating : 0;
  const best = person.maxRating && person.maxRating > 0 ? person.maxRating : 0;
  const next = rating ? nextRank(rating) : null;
  const floor = next ? RANKS[RANKS.indexOf(next) - 1].min : 0;
  const links = profileLinkList(person.links);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <header
        className={cn(
          "u-panel grid content-between gap-5 p-5 sm:gap-6 sm:p-8",
          person.codeforcesHandle ? "lg:col-span-8" : "lg:col-span-12",
        )}
      >
        {/* on a phone the rank and the badges run under the picture */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-4 sm:grid-rows-[auto_1fr] sm:gap-x-6 sm:gap-y-3">
          <UserAvatar
            {...person}
            codeforcesHandle={handle}
            size={96}
            className="max-sm:!size-[76px] sm:row-span-2"
          />
          <div className="min-w-0 max-sm:self-center">
            <p className="t-eyebrow max-sm:hidden">{eyebrow}</p>
            <h1 className="t-d2 break-words max-sm:text-[34px] sm:mt-2">
              {name || handle}
            </h1>
            {name && (
              <p className="t-num mt-1.5 break-words text-sm font-semibold sm:hidden">
                {handle}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 max-sm:col-span-2 sm:col-start-2 sm:content-start">
            {name && (
              <span className="t-num font-semibold max-sm:hidden">
                {handle}
              </span>
            )}
            {person.codeforcesHandle && <Rank rating={rating} showRating />}
            {person.organization && (
              <span className="t-muted">{person.organization}</span>
            )}
            {badges}
          </div>
        </div>
        {person.bio && (
          <p className="t-lg max-w-[60ch] whitespace-pre-line break-words">
            {person.bio}
          </p>
        )}
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-3">
            {/* a row of buttons; on a phone, tiles with the site's name */}
            <div
              className="u-plinks"
              data-count={links.length + (person.codeforcesHandle ? 1 : 0)}
            >
              {person.codeforcesHandle && (
                <a
                  href={`https://codeforces.com/profile/${person.codeforcesHandle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="u-btn u-btn--sm"
                  data-long
                >
                  <BrandIcon name="codeforces" />
                  Codeforces
                  <ArrowUpRight className="max-sm:hidden" aria-hidden="true" />
                </a>
              )}
              {links.map(({ key, label, username, href }) => (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="u-btn u-btn--sm max-w-full"
                  data-long={key === "x" || key === "leetcode" || undefined}
                  aria-label={`${label}: ${username}`}
                  title={`${label}: ${username}`}
                >
                  {key === "website" ? (
                    <Globe aria-hidden="true" />
                  ) : (
                    <BrandIcon name={key} />
                  )}
                  <span className="truncate max-sm:hidden">{username}</span>
                  <span className="sm:hidden">{label}</span>
                </a>
              ))}
            </div>
            {actions && <div className="u-pacts">{actions}</div>}
          </div>
          {note}
        </div>
      </header>

      {person.codeforcesHandle && (
        <section
          className="u-inverse grid content-between gap-8 rounded-lg p-6 sm:p-8 lg:col-span-4"
          aria-label="Codeforces rating"
        >
          <div>
            <p className="t-eyebrow">Codeforces rating</p>
            <p className="t-num-xl mt-3">{rating || "-"}</p>
            <p className="t-h2 mt-2">{rankName(rating)}</p>
          </div>
          <div className="grid gap-3">
            {next ? (
              <>
                <p>
                  <b className="t-num">{next.min - rating}</b> points to{" "}
                  {next.name}
                </p>
                <Bar
                  value={((rating - floor) / (next.min - floor)) * 100}
                  label={`Progress to ${next.name}`}
                />
                <p className="t-sm t-num flex justify-between">
                  <span>{floor}</span>
                  <span>{next.min}</span>
                </p>
              </>
            ) : rating ? (
              <p>The highest rank on Codeforces.</p>
            ) : (
              <p>No rated contest yet.</p>
            )}
            {best > 0 && (
              <p className="t-sm">
                Highest rating <b className="t-num">{best}</b> ·{" "}
                {rankName(best)}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
