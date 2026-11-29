import { ogImage } from "@/lib/og";

export const alt = "Training sessions and live workspace — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Training",
    title: ["Build your", "next set."],
    panel: {
      label: "Solo or with friends",
      value: "5 modes",
      rows: [
        {
          slot: "M",
          name: "Ladder, Weakness, Speed, Contest, Endurance",
          state: "#c8f52a",
        },
        {
          slot: "L",
          name: "110 ladder levels",
          value: "900–4050",
        },
        {
          slot: "T",
          name: "Filter by Codeforces topics",
        },
        {
          slot: "R",
          name: "Open a shared room with friends",
          state: "solved",
        },
        {
          slot: "W",
          name: "Solve in the workspace or on the judge",
        },
      ],
    },
  });
}
