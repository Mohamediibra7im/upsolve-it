"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, ExternalLink } from "lucide-react";
import BrandIcon from "@/components/shared/BrandIcon";
import { Button } from "@/components/ui/button";
import { Rank } from "@/components/ui/kit";
import { useUser } from "@/hooks/auth";
import { apiClient } from "@/lib/apiClient";
import type { User } from "@/types/User";
import { FormError, PasswordField, VerificationCode } from "./AuthFrame";

export type Judge = "codeforces" | "atcoder";

/** `field` is the one on the judge's own profile that takes the code. */
const JUDGES = {
  codeforces: {
    name: "Codeforces",
    field: "First name",
    settingsUrl: "https://codeforces.com/settings/social",
  },
  atcoder: {
    name: "AtCoder",
    field: "Affiliation",
    settingsUrl: "https://atcoder.jp/settings",
  },
} as const;

const reason = (err: unknown) =>
  err instanceof Error && err.message
    ? err.message
    : "We could not reach the server. Try again in a minute.";

/** What the account has on one judge. */
const stateOf = (user: User, judge: Judge) =>
  judge === "codeforces"
    ? {
        handle: user.codeforcesHandle || null,
        verified: user.isVerified,
        pending: user.pendingCodeforces ?? null,
        otherVerified: user.atcoderVerified,
      }
    : {
        handle: user.links?.atcoder || null,
        verified: user.atcoderVerified,
        pending: user.pendingAtcoder ?? null,
        otherVerified: user.isVerified,
      };

/** The short code a member pastes into a judge profile, and its clock. */
export function useJudgeCode() {
  const { generateVerificationCode } = useUser();
  const [code, setCode] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const request = async () => {
    setError(null);
    setLoading(true);
    const res = await generateVerificationCode();
    setLoading(false);
    if (res.success) {
      setCode(res.data.code);
      setExpiresAt(res.data.expiresAt);
      setNow(Date.now());
    } else setError(res.error || "We could not create a code. Try again.");
  };
  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);
  const secondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));

  return {
    code,
    secondsLeft,
    live: Boolean(code) && secondsLeft > 0,
    loading,
    error,
    request,
  };
}

type JudgeCode = ReturnType<typeof useJudgeCode>;

/**
 * One judge. First its handle is typed and looked up; then the code is pasted
 * into the named field of the judge's profile and read back from there. In
 * Settings a proven handle can also be changed or removed: the old one stays
 * until the new one is proven.
 */
export function JudgeRow({
  judge,
  user,
  onUser,
  code,
  settings = false,
}: {
  judge: Judge;
  user: User;
  /** Gets the account as the server returned it. */
  onUser: (user: User) => void;
  code: JudgeCode;
  /** In Settings the row shows the code itself and a proven handle can be edited. */
  settings?: boolean;
}) {
  const { name, field, settingsUrl } = JUDGES[judge];
  const { handle, verified, pending, otherVerified } = stateOf(user, judge);
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"view" | "edit" | "remove">("view");
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A proven Codeforces handle can reset the password, so the server asks a
  // member for theirs before one is added, changed or removed.
  const asksPassword =
    judge === "codeforces" && (user.isVerified || user.atcoderVerified);
  const waiting = pending ?? (verified ? null : handle);
  const open = (next: typeof mode) => {
    setError(null);
    setPassword("");
    setTyped(next === "edit" && !verified ? (handle ?? "") : "");
    setMode(next);
  };

  const post = async (path: string, body?: object) => {
    setError(null);
    setBusy(true);
    try {
      const res = await apiClient.post<{ user: User }>(path, body);
      setPassword("");
      setTyped("");
      setMode("view");
      onUser(res.user);
      return true;
    } catch (err) {
      setError(reason(err));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const verify = () => post(`/api/auth/verify-${judge}-profile`);

  const passwordField = (
    <PasswordField
      id={`judge-${judge}-password`}
      label="Your Upsolve It password"
      placeholder="Your current password"
      value={password}
      onChange={(e) => setPassword(e.target.value)}
      autoComplete="current-password"
    >
      <span className="u-hint">
        Asked because a verified Codeforces handle can reset your password.
      </span>
    </PasswordField>
  );
  const link = (text: string, onClick: () => void) => (
    <button type="button" className="t-link" disabled={busy} onClick={onClick}>
      {text}
    </button>
  );

  let body: ReactNode = null;
  if (mode === "remove") {
    body = (
      <form
        className="grid max-w-md gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void post("/api/auth/remove-handle", {
            judge,
            ...(asksPassword && verified && { password }),
          });
        }}
      >
        <p className="t-sm t-muted">
          Remove <b className="text-ink">{handle}</b> from your account? New
          results from {name} will stop coming in
          {judge === "codeforces" &&
            ", and your rating and Codeforces photo go with it"}
          .
        </p>
        {asksPassword && verified && passwordField}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="submit" variant="destructive" disabled={busy}>
            {busy ? "Removing…" : `Remove ${name}`}
          </Button>
          <Button type="button" variant="ghost" onClick={() => open("view")}>
            Cancel
          </Button>
        </div>
      </form>
    );
  } else if (mode === "edit" || !handle) {
    body = (
      <form
        className="grid max-w-xl gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void post(`/api/auth/connect-${judge}`, {
            handle: typed.trim(),
            ...(asksPassword && { password }),
          });
        }}
      >
        {verified && (
          <p className="t-sm t-muted">
            <b className="text-ink">{handle}</b> stays on your account until you
            verify the new one.
          </p>
        )}
        <input
          id={`judge-${judge}`}
          aria-label={verified ? `New ${name} handle` : `Your ${name} handle`}
          className="u-input"
          required
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={`Your ${name} handle, e.g. mona_adel`}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
        />
        {asksPassword && passwordField}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="submit" variant="outline" disabled={busy}>
            {busy ? "Looking it up…" : verified ? "Continue" : "Connect"}
          </Button>
          {handle && (
            <Button type="button" variant="ghost" onClick={() => open("view")}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    );
  } else if (waiting && (!settings || (started && code.live))) {
    body = (
      <>
        {settings && (
          <VerificationCode code={code.code} secondsLeft={code.secondsLeft} />
        )}
        <p className="t-sm t-muted">
          Paste the code into <b className="text-ink">{field}</b> on the {name}{" "}
          profile of <b className="text-ink">{waiting}</b> and save. Then verify
          here and put your old text back.
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button disabled={busy || !code.live} onClick={() => void verify()}>
            {busy ? "Checking your profile…" : `Verify ${name}`}
          </Button>
          <Button asChild variant="outline">
            <a href={settingsUrl} target="_blank" rel="noopener noreferrer">
              Open {name} settings
              <ExternalLink />
            </a>
          </Button>
        </div>
      </>
    );
  } else if (waiting) {
    body = (
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={code.loading}
          onClick={() => {
            setStarted(true);
            if (!code.live) void code.request();
          }}
        >
          {code.loading ? "Getting your code…" : `Verify ${waiting}`}
        </Button>
        {started && code.code && !code.loading && (
          <p className="t-sm t-muted">That code ran out of time.</p>
        )}
      </div>
    );
  }

  return (
    <li className="grid gap-3 border-b border-line py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="inline-flex items-center gap-2 text-[15px] font-semibold">
          <BrandIcon name={judge} />
          {name}
        </h3>
        {verified ? (
          <span className="u-badge u-badge--solved">
            <Check aria-hidden="true" />
            Verified
          </span>
        ) : (
          <span className={handle ? "u-badge u-badge--pending" : "u-badge"}>
            {handle ? "Not verified" : "Not connected"}
          </span>
        )}
      </div>

      {handle && mode === "view" && (
        <p className="t-sm flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <b className="truncate text-[15px]">{handle}</b>
          {judge === "codeforces" && <Rank rating={user.rating} showRating />}
          {(settings || !verified) &&
            !pending &&
            link("Change", () => open("edit"))}
          {settings &&
            !pending &&
            (!verified || otherVerified) &&
            link("Remove", () => open("remove"))}
        </p>
      )}
      {pending && mode === "view" && (
        <p className="t-sm t-muted flex flex-wrap gap-x-3 gap-y-1">
          <span>
            Changing to <b className="text-ink">{pending}</b>. {handle} stays
            until you verify it.
          </span>
          {link("Cancel the change", () => {
            setStarted(false);
            void post("/api/auth/cancel-handle-change", { judge });
          })}
        </p>
      )}
      {body}
      {settings && started && code.error && <FormError>{code.error}</FormError>}
      {error && <FormError>{error}</FormError>}
    </li>
  );
}

/** Settings: the judges on the account, each with its own status. */
export function JudgeSettings() {
  const { user, setUser } = useUser();
  const code = useJudgeCode();
  if (!user) return null;
  return (
    <ul className="px-5">
      {(["codeforces", "atcoder"] as const).map((judge) => (
        <JudgeRow
          key={judge}
          judge={judge}
          user={user}
          onUser={setUser}
          code={code}
          settings
        />
      ))}
    </ul>
  );
}
