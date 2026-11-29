import { ogImage } from "@/lib/og";

export const alt = "Admin logs — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Admin · Logs",
    title: ["Audit", "trail."],
    panel: {
      label: "Every admin action",
      value: "Events",
      rows: [
        {
          slot: "H",
          name: "Filter by the admin's handle",
        },
        {
          slot: "A",
          name: "Filter by exact action name",
          value: "SYNC_RATING",
          state: "#c8f52a",
        },
        {
          slot: "E",
          name: "Filter by entity",
          value: "User",
        },
        {
          slot: "!",
          name: "Role changes and account deletions",
          state: "failed",
        },
      ],
    },
  });
}
