import { ogImage } from "@/lib/og";

export const alt = "Session review | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Session review",
    title: ["How the", "set went."],
    panel: {
      label: "Problem by problem",
      value: "Review",
      rows: [
        {
          slot: "A",
          name: "Ahead of the expected pace",
          value: "5 min",
          state: "solved",
        },
        {
          slot: "B",
          name: "On the expected pace",
          value: "12 min",
          state: "solved",
        },
        {
          slot: "C",
          name: "An opportunity to build speed",
          value: "24 min",
          state: "solved",
        },
        {
          slot: "D",
          name: "A good problem to revisit",
          value: "2 tries",
          state: "failed",
        },
        {
          slot: "+",
          name: "Add missed problems to your queue",
          state: "#c8f52a",
        },
      ],
    },
  });
}
