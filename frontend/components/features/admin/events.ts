/** What the site writes to its log, in words. The backend's logAction calls
 *  are the source: an action missing here still shows, by its own name. */

type Tone = "failed" | "pending";
type Kind = {
  area: string;
  /** For the filter. */
  label: string;
  /** Follows the name of who did it; `whom` is who it was done to. */
  text: (whom: string) => string;
  tone?: Tone;
};

const account = (label: string, text: Kind["text"], tone?: Tone): Kind => ({
  area: "User",
  label,
  text,
  tone,
});

export const EVENTS: Record<string, Kind> = {
  LOGIN: account("Logged in", () => "logged in"),
  REGISTER: account("Signed up", () => "signed up"),
  LOGIN_FAILED: account(
    "Wrong password",
    () => "typed a wrong password",
    "pending",
  ),
  PASSWORD_RESET: account(
    "Password reset by email",
    () => "reset their password by email",
    "pending",
  ),
  PASSWORD_CHANGED: account(
    "Password changed",
    () => "changed their password",
    "pending",
  ),
  EMAIL_CHANGED: account(
    "Email changed",
    () => "changed their email",
    "pending",
  ),
  HANDLE_CHANGED: account(
    "Judge handle changed",
    () => "changed a judge handle",
    "pending",
  ),
  HANDLE_REMOVED: account(
    "Judge handle removed",
    () => "removed a judge handle",
    "pending",
  ),
  SEND_EMAIL_CODE: account(
    "Email sent again",
    (whom) => `sent the confirmation email to ${whom} again`,
  ),
  SYNC_RATING: account(
    "Rating updated",
    (whom) => `updated the rating of ${whom}`,
  ),
  UPDATE_ROLE: account(
    "Role changed",
    (whom) => `changed the role of ${whom}`,
    "pending",
  ),
  LOCK_USER: account("Locked", (whom) => `locked ${whom}`, "failed"),
  UNLOCK_USER: account("Unlocked", (whom) => `unlocked ${whom}`),
  SIGN_OUT_USER: account(
    "Signed out by an admin",
    (whom) => `signed ${whom} out everywhere`,
    "pending",
  ),
  DELETE_USER: account(
    "Deleted by an admin",
    (whom) => `deleted the account of ${whom}`,
    "failed",
  ),
  DELETE_ACCOUNT: account(
    "Deleted their own account",
    () => "deleted their own account",
    "failed",
  ),
  CREATE_ANNOUNCEMENT: {
    area: "Announcement",
    label: "Written",
    text: () => "wrote an announcement",
  },
  UPDATE_ANNOUNCEMENT: {
    area: "Announcement",
    label: "Edited",
    text: () => "edited an announcement",
  },
  PUBLISH_ANNOUNCEMENT: {
    area: "Announcement",
    label: "Published",
    text: () => "published an announcement",
  },
  UNPUBLISH_ANNOUNCEMENT: {
    area: "Announcement",
    label: "Taken down",
    text: () => "took an announcement down",
    tone: "pending",
  },
  DELETE_ANNOUNCEMENT: {
    area: "Announcement",
    label: "Deleted",
    text: () => "deleted an announcement",
    tone: "failed",
  },
  ANSWER_FEEDBACK: {
    area: "Feedback",
    label: "Answered",
    text: () => "answered a message",
  },
  EDIT_FEEDBACK_REPLY: {
    area: "Feedback",
    label: "Reply edited",
    text: () => "edited the reply to a message",
  },
  END_SESSION: {
    area: "Training",
    label: "Session ended by an admin",
    text: (whom) => `ended a session of ${whom}`,
    tone: "pending",
  },
  END_OPEN_SESSIONS: {
    area: "Training",
    label: "All open sessions ended by an admin",
    text: () => "ended every session left open",
    tone: "pending",
  },
  CHANGE_LOG_TIME: {
    area: "AuditLog",
    label: "Log time changed",
    text: () => "changed how long the log is kept",
    tone: "pending",
  },
  CLEAR_STATEMENT: {
    area: "ProblemStatement",
    label: "Saved statement cleared",
    text: () => "cleared a saved statement",
  },
  FRIEND_REQUEST_SENT: {
    area: "FriendRequest",
    label: "Request sent",
    text: (whom) => `asked ${whom} to be friends`,
  },
  FRIEND_REQUEST_ACCEPTED: {
    area: "FriendRequest",
    label: "Request accepted",
    text: (whom) => `became friends with ${whom}`,
  },
  FRIEND_REQUEST_DECLINED: {
    area: "FriendRequest",
    label: "Request declined",
    text: (whom) => `declined the request of ${whom}`,
  },
  FRIEND_REQUEST_CANCELLED: {
    area: "FriendRequest",
    label: "Request cancelled",
    text: (whom) => `took back the request to ${whom}`,
  },
  FRIEND_REMOVED: {
    area: "Friendship",
    label: "Friend removed",
    text: (whom) => `removed ${whom} from their friends`,
  },
};

export const EVENT_AREAS = [
  ["", "Everything"],
  ["User", "Accounts"],
  ["Announcement", "Announcements"],
  ["Feedback", "Feedback"],
  ["Training", "Sessions"],
  ["ProblemStatement", "Problems"],
  ["FriendRequest", "Friend requests"],
  ["Friendship", "Friends"],
] as const;

type Details = Record<string, unknown>;
const WHOM = [
  "targetUsername",
  "targetHandle",
  "handle",
  "toHandle",
  "fromHandle",
  "friendHandle",
];

/** Who an action was done to, as the log wrote it down that day. */
export const whomOf = (details: Details = {}) =>
  String(WHOM.map((key) => details[key]).find(Boolean) ?? "someone");

/** The rest of what was written down. Ids say nothing to a reader, and the
 *  name is in the sentence already. */
export const detailsOf = (details: Details = {}) =>
  Object.entries(details)
    .filter(
      ([key, value]) =>
        !/id$/i.test(key) &&
        !WHOM.includes(key) &&
        key !== "matchedReverseRequest" &&
        value !== undefined &&
        value !== null &&
        value !== "",
    )
    .map(([key, value]) => {
      const name =
        key === "ip"
          ? "IP"
          : key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
      return `${name}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`;
    })
    .join(", ");

/** The sentence after the actor's name. */
export const sentenceOf = (action: string, details?: Details) =>
  EVENTS[action]?.text(whomOf(details)) ??
  action.replaceAll("_", " ").toLowerCase();

export const toneOf = (action: string) => EVENTS[action]?.tone;
