/** `website` is an https URL; every other value is a username on that platform. */
export interface ProfileLinks {
  github: string;
  linkedin: string;
  x: string;
  website: string;
  atcoder: string;
  leetcode: string;
}

export interface User {
  _id: string;
  /** What the account logs in with. Older accounts: their Codeforces handle. */
  username: string;
  /** The account's own address; null on accounts made before sign-up asked for one. */
  email: string | null;
  emailVerified: boolean;
  /** A new address waiting for its code. `email` stays the account's until then. */
  pendingEmail?: string | null;
  /** Missing on an account that proved itself with AtCoder alone. */
  codeforcesHandle: string;
  rating: number;
  avatar: string;
  rank: string;
  maxRating: number;
  maxRank: string;
  organization?: string;
  lastSyncTime?: number;
  role: "user" | "admin";
  /** The Codeforces handle was shown to be theirs. */
  isVerified: boolean;
  /** Locked out by an admin. Sent on the admin users list only. */
  locked?: boolean;
  /** Admin users list only: the newest sign-in, and the newest session start (ms). */
  lastLoginAt?: string | null;
  lastSessionAt?: number | null;
  /** Admin users list only: on the site right now, and when they last came or went. */
  online?: boolean;
  lastSeenAt?: string | null;
  /** The AtCoder handle in `links.atcoder` was shown to be theirs. */
  atcoderVerified: boolean;
  /** A handle a verified one is being changed to. The verified one stays until this is verified. */
  pendingCodeforces?: string | null;
  pendingAtcoder?: string | null;
  /** Opt-in: true when their page under /u/ is visible to anyone. */
  publicProfile?: boolean;
  displayName?: string;
  bio?: string;
  links?: Partial<ProfileLinks>;
  /** A glyph-avatar value; empty means the Codeforces photo is used. */
  glyphAvatar?: string;
  createdAt?: string;
}
