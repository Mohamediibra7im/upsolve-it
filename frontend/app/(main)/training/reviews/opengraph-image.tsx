import { ogImage } from "@/lib/og";

export const alt = "Training history and session reviews — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Reviews",
    title: ["Look back,", "move on."],
    panel: {
      label: "Past training sessions",
      value: "History",
      rows: [
        {
          slot: "1",
          name: "Every finished session, newest first",
          state: "solved",
        },
        {
          slot: "2",
          name: "Sessions with a problem left to upsolve",
          state: "#c8f52a",
        },
        {
          slot: "3",
          name: "Problems solved across your sets",
        },
        {
          slot: "%",
          name: "Solve rate and performance per session",
        },
      ],
    },
  });
}
