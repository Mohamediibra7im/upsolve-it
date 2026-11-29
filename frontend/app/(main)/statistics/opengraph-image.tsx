import { ogImage } from "@/lib/og";

export const alt = "Your statistics | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Statistics",
    title: ["Your work,", "in numbers."],
    panel: {
      label: "Progress and breakdown",
      value: "Stats",
      rows: [
        {
          slot: "%",
          name: "Solve rate across your sessions",
          state: "solved",
        },
        {
          slot: "P",
          name: "Average and best performance",
          state: "#c8f52a",
        },
        {
          slot: "T",
          name: "Performance trend over time",
        },
        {
          slot: "5",
          name: "Breakdown by training mode",
        },
        {
          slot: "H",
          name: "Complete training session log",
        },
      ],
    },
  });
}
