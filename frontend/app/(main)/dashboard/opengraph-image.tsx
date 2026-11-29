import { ogImage } from "@/lib/og";

export const alt = "Practice dashboard — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Dashboard",
    title: ["Today's", "practice."],
    panel: {
      label: "What to do next",
      value: "Today",
      rows: [
        {
          slot: "1",
          name: "Daily upsolve goal",
          value: "1 problem",
          state: "#c8f52a",
        },
        {
          slot: "Q",
          name: "Problems owed in your queue",
          value: "oldest first",
        },
        {
          slot: "7",
          name: "Consistency over the last 7 days",
          state: "solved",
        },
        {
          slot: "S",
          name: "Training and upsolve streaks",
        },
        {
          slot: "+",
          name: "One year of practice on one heatmap",
        },
      ],
    },
  });
}
