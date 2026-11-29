import { ogImage } from "@/lib/og";

export const alt = "Your activity | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Profile · Activity",
    title: ["Every day", "you trained."],
    panel: {
      label: "Last 12 months",
      value: "365d",
      rows: [
        {
          slot: "1",
          name: "Year-round practice activity heatmap",
          state: "#c8f52a",
        },
        {
          slot: "2",
          name: "Problems solved and upsolved by day",
          state: "solved",
        },
        {
          slot: "3",
          name: "Active days and longest streak",
        },
        {
          slot: "5",
          name: "Five most recent training sessions",
        },
      ],
    },
  });
}
