import { ogImage } from "@/lib/og";

export const alt = "Admin overview — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Admin · Overview",
    title: ["Platform", "overview."],
    panel: {
      label: "Across the platform",
      value: "Admin",
      rows: [
        {
          slot: "U",
          name: "Total, recent and active users",
          state: "#c8f52a",
        },
        {
          slot: "S",
          name: "Sessions and platform solve rate",
          state: "solved",
        },
        {
          slot: "7d",
          name: "7-day activity trend",
          value: "users · solves",
        },
        {
          slot: "R",
          name: "Rating distribution by rank band",
        },
        {
          slot: "5",
          name: "Sessions and solves by training mode",
        },
      ],
    },
  });
}
