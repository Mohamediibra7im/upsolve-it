import { ogImage } from "@/lib/og";

export const alt = "Log in to Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Log in",
    title: ["Welcome", "back."],
    panel: {
      label: "Pick up where you left off",
      value: "Today",
      rows: [
        {
          slot: "1",
          name: "Sign in with username or email",
          state: "solved",
        },
        {
          slot: "CF",
          name: "Existing Codeforces handle works",
          value: "no redo",
        },
        {
          slot: "2",
          name: "Next contest countdown",
          value: "CF + AC",
        },
        {
          slot: "+",
          name: "Add today to your practice streak",
          state: "#c8f52a",
        },
      ],
    },
  });
}
