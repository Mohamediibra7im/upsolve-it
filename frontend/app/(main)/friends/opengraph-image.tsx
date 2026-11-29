import { ogImage } from "@/lib/og";

export const alt = "Friends and upsolve standings — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Friends",
    title: ["Train and", "compare."],
    panel: {
      label: "Upsolve standings",
      value: "Friends",
      rows: [
        {
          slot: "1",
          name: "Ranked by live upsolve streak",
          state: "#c8f52a",
        },
        {
          slot: "2",
          name: "Then by fewest problems waiting",
          state: "solved",
        },
        {
          slot: "3",
          name: "Shared problems you both still owe",
        },
        {
          slot: "4",
          name: "Sessions, solves and rating side by side",
        },
      ],
    },
  });
}
