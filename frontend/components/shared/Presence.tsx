/** "3 days ago" style, for when someone last did something. */
function ago(at?: string | number | null) {
  if (!at) return "Never";
  const ms = Date.now() - new Date(at).getTime();
  const units: [number, string][] = [
    [86_400_000 * 365, "year"],
    [86_400_000 * 30, "month"],
    [86_400_000, "day"],
    [3_600_000, "hour"],
    [60_000, "minute"],
  ];
  for (const [size, unit] of units)
    if (ms >= size) {
      const n = Math.floor(ms / size);
      return `${n} ${unit}${n > 1 ? "s" : ""} ago`;
    }
  return "Just now";
}

/** A green dot while someone is online; otherwise when they were last here. */
export default function Presence({
  online,
  lastSeenAt,
}: {
  online?: boolean;
  lastSeenAt?: string | null;
}) {
  if (online)
    return (
      <span className="t-sm inline-flex items-center gap-1.5 whitespace-nowrap text-solved">
        <span aria-hidden className="h-2 w-2 rounded-full bg-solved" />
        Online
      </span>
    );
  if (!lastSeenAt) return null;
  return (
    <span className="t-sm t-muted whitespace-nowrap">
      Seen {ago(lastSeenAt).toLowerCase()}
    </span>
  );
}
