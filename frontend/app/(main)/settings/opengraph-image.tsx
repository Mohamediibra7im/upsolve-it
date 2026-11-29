import { ogImage } from "@/lib/og";

export const alt = "Account settings — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Settings",
    title: ["Your", "account."],
    panel: {
      label: "Sections",
      value: "4 parts",
      rows: [
        {
          slot: "01",
          name: "Profile, bio and judge links",
          value: "CF + AC",
        },
        {
          slot: "02",
          name: "Handle verification, email & password",
          state: "solved",
        },
        {
          slot: "03",
          name: "Weekly upsolve reminder email",
          state: "#c8f52a",
        },
        {
          slot: "04",
          name: "Public profile and session",
          value: "/u/handle",
        },
      ],
    },
  });
}
