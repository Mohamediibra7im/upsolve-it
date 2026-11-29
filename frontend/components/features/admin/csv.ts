/** Saves rows as a CSV file. Every cell is quoted, and a leading = + - @ is
 *  defused so a spreadsheet never runs it as a formula. */
export function downloadCsv(name: string, rows: unknown[][]) {
  const cell = (value: unknown) => {
    const text = value == null ? "" : String(value);
    const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const blob = new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** "3 days ago" style, for when someone last did something. */
export function ago(at?: string | number | null) {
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
