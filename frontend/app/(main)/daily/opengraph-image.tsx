import { ogImage } from "@/lib/og";

export const alt = "Daily problems | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Daily problems",
    title: ["One a day.", "Keep the streak."],
    panel: {
      label: "Today",
      value: "Daily",
      rows: [
        {
          slot: "CF",
          name: "One problem from Codeforces",
          value: "random rating",
        },
        {
          slot: "AC",
          name: "One problem from AtCoder",
          value: "random rating",
        },
        {
          slot: "1",
          name: "Solve either one before the day ends",
          state: "solved",
        },
        {
          slot: "7d",
          name: "A streak for every day in a row",
          state: "#c8f52a",
        },
      ],
    },
  });
}
