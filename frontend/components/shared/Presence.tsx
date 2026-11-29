import { ago } from "@/components/features/admin/csv";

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
