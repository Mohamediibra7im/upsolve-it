import { ogImage } from "@/lib/og";

export const alt = "Your achievements — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Profile · Achievements",
    title: ["Milestones", "earned."],
    panel: {
      label: "Practice milestones",
      value: "Badges",
      rows: [
        {
          slot: "1",
          name: "First training sessions and solves",
          state: "solved",
        },
        {
          slot: "2",
          name: "Upsolve queue clearing milestones",
          state: "solved",
        },
        {
          slot: "3",
          name: "Multi-day practice streak goals",
          state: "#c8f52a",
        },
        {
          slot: "4",
          name: "Live progress toward your next milestone",
        },
      ],
    },
  });
}
