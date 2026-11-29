import { ogImage } from "@/lib/og";

export const alt = "Reset your password | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Password recovery",
    title: ["Reset your", "password."],
    panel: {
      label: "Three steps back in",
      value: "3 steps",
      rows: [
        {
          slot: "1",
          name: "Find your account",
          value: "handle or email",
          state: "solved",
        },
        {
          slot: "2",
          name: "Prove it is yours",
          value: "email or CF",
          state: "#c8f52a",
        },
        {
          slot: "3",
          name: "Choose a new password",
          value: "back in",
        },
      ],
    },
  });
}
