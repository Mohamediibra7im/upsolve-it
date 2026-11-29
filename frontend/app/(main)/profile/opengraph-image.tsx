import { ogImage, RANK_HEX } from "@/lib/og";

export const alt = "Your profile overview | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Profile · Overview",
    title: ["Your rank", "and stats."],
    panel: {
      label: "Practice overview",
      value: "Profile",
      rows: [
        {
          slot: "R",
          name: "Codeforces rating and next rank",
          state: RANK_HEX.expert,
        },
        {
          slot: "S",
          name: "Training sessions and solve rate",
          state: "solved",
        },
        {
          slot: "U",
          name: "Problems upsolved from your queue",
        },
        {
          slot: "7",
          name: "Training streak and 7-day consistency",
          state: "#c8f52a",
        },
        {
          slot: "A",
          name: "Next achievements closest to done",
        },
      ],
    },
  });
}
