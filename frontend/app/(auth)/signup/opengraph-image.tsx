import { ogImage } from "@/lib/og";

export const alt = "Create an account on Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Create an account",
    title: ["Start your", "practice."],
    panel: {
      label: "Three steps to begin",
      value: "Free",
      rows: [
        {
          slot: "1",
          name: "Account",
          value: "username & email",
          state: "solved",
        },
        {
          slot: "2",
          name: "Confirm your email",
          value: "6-digit code",
          state: "solved",
        },
        {
          slot: "3",
          name: "Connect and verify your judges",
          value: "CF or AC",
          state: "#c8f52a",
        },
        {
          slot: "+",
          name: "Timed sets and one upsolve queue",
        },
      ],
    },
  });
}
