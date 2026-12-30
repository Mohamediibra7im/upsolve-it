import type { ProfileLinks, User } from "@/types/User";

export type LinkKey = keyof ProfileLinks;

/** A pasted profile URL of one platform; captures the username. */
const profileUrl = (host: string, path = "") =>
  new RegExp(
    `^(?:https?://)?(?:[a-z0-9-]+\\.)?${host}/${path}@?([^/?#\\s]+)`,
    "i",
  );

// The username rules repeat the API's (backend/src/modules/auth/dto/update-profile.dto.ts),
// which is the one that decides. `website` has no base: it is the URL itself.
export const PLATFORMS: ReadonlyArray<{
  key: LinkKey;
  label: string;
  placeholder: string;
  base?: string;
  url?: RegExp;
  username?: RegExp;
  allowed?: string;
}> = [
  {
    key: "github",
    label: "GitHub",
    placeholder: "octocat",
    base: "https://github.com/",
    url: profileUrl("github\\.com"),
    username: /^[A-Za-z\d](?:[A-Za-z\d]|-(?=[A-Za-z\d])){0,38}$/,
    allowed: "letters, digits and single hyphens",
  },
  {
    key: "linkedin",
    label: "LinkedIn",
    placeholder: "your-name-1a2b3c",
    base: "https://www.linkedin.com/in/",
    url: profileUrl("linkedin\\.com", "in/"),
    username: /^[\p{L}0-9-]{3,100}$/u,
    allowed: "letters (including accented), digits and hyphens",
  },
  {
    key: "x",
    label: "X (Twitter)",
    placeholder: "username",
    base: "https://x.com/",
    url: profileUrl("(?:x|twitter)\\.com"),
    username: /^[A-Za-z0-9_]{1,15}$/,
    allowed: "letters, digits and underscores, up to 15",
  },
  {
    key: "website",
    label: "Website",
    placeholder: "https://your-site.com",
  },
  {
    key: "atcoder",
    label: "AtCoder",
    placeholder: "username",
    base: "https://atcoder.jp/users/",
    url: profileUrl("atcoder\\.jp", "users/"),
    username: /^[A-Za-z0-9_]{3,16}$/,
    allowed: "letters, digits and underscores, 3 to 16",
  },
  {
    key: "leetcode",
    label: "LeetCode",
    placeholder: "username",
    base: "https://leetcode.com/u/",
    url: profileUrl("leetcode\\.com", "(?:u/)?"),
    username: /^[A-Za-z0-9_-]{1,40}$/,
    allowed: "letters, digits, hyphens and underscores",
  },
];

/** Where a handle's public page is. A bare handle has always been Codeforces. */
export const publicPagePath = (
  judge: "codeforces" | "atcoder",
  handle: string,
) => (judge === "atcoder" ? `/u/atcoder/${handle}` : `/u/${handle}`);

/** Where this member's public page is; null while no handle is proven theirs. */
export function ownPublicPage(
  user: Pick<
    User,
    "codeforcesHandle" | "isVerified" | "atcoderVerified" | "links"
  >,
) {
  if (user.isVerified && user.codeforcesHandle)
    return publicPagePath("codeforces", user.codeforcesHandle);
  if (user.atcoderVerified && user.links?.atcoder)
    return publicPagePath("atcoder", user.links.atcoder);
  return null;
}

const platform = (key: LinkKey) => PLATFORMS.find((p) => p.key === key)!;

function isHttpsUrl(value: string) {
  if (value.length > 200 || !/^https:\/\/[^\s<>"'`\\]+$/.test(value)) {
    return false;
  }
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

/**
 * What to keep from what someone typed or pasted into a link field: the
 * username out of a profile URL of that platform (percent-encoding undone), a
 * leading @ dropped, and https:// put in front of a bare website address.
 * Usernames come back in Unicode NFC form. Anything else is returned trimmed,
 * for linkError to judge.
 */
export function normalizeLink(key: LinkKey, raw: string): string {
  const value = raw.trim();
  const { url } = platform(key);
  if (!url) {
    return value && !/^[a-z][a-z0-9+.-]*:/i.test(value)
      ? `https://${value}`
      : value;
  }
  const match = url.exec(value)?.[1];
  return (match ? decodeSegment(match) : value)
    .replace(/^@/, "")
    .normalize("NFC");
}

/**
 * A username taken from a pasted URL, with percent-encoding undone
 * (jos%C3%A9 -> josé). A malformed sequence is kept as it was, so linkError
 * rejects it with its usual message instead of the field throwing.
 */
function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Why a normalized value cannot be saved, in words for the person typing; null when it can. */
export function linkError(key: LinkKey, value: string): string | null {
  if (!value) return null;
  const { label, username, allowed } = platform(key);
  if (!username) {
    return isHttpsUrl(value)
      ? null
      : "Enter a full address that starts with https://, like https://your-site.com.";
  }
  return username.test(value)
    ? null
    : `Enter your ${label} username (${allowed}) or paste your ${label} profile link.`;
}

/** The filled-in links, ready to render. Hrefs are built here and nowhere else. */
export function profileLinkList(links?: Partial<ProfileLinks> | null) {
  return PLATFORMS.flatMap(({ key, label, base }) => {
    const value = links?.[key];
    // A value the rules would not accept is never turned into a link.
    if (!value || linkError(key, value)) return [];
    return [
      {
        key,
        label,
        username: base ? value : value.replace(/^https:\/\/|\/$/g, ""),
        href: base ? base + encodeURIComponent(value) : value,
      },
    ];
  });
}
