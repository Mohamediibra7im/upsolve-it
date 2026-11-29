import { ogImage } from "@/lib/og";

export const alt = "Upsolve queue — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Upsolve queue",
    title: ["Clear what", "you missed."],
    panel: {
      label: "Sessions and contests",
      value: "Queue",
      rows: [
        {
          slot: "1",
          name: "Problems missed in training sets",
          state: "failed",
        },
        {
          slot: "2",
          name: "90 days of Codeforces contests",
          value: "synced",
        },
        {
          slot: "3",
          name: "Auto-marked solved when accepted",
          state: "solved",
        },
        {
          slot: "4",
          name: "Keep notes on the idea that cracked it",
        },
        {
          slot: "7d",
          name: "Re-solve reminders for spaced practice",
          state: "#c8f52a",
        },
      ],
    },
  });
}
