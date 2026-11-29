import { ogImage } from "@/lib/og";

export const alt = "Admin announcements — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Admin · Announcements",
    title: ["Site", "notices."],
    panel: {
      label: "Announcement states",
      value: "4 states",
      rows: [
        {
          slot: "L",
          name: "Live on the site now",
          state: "solved",
        },
        {
          slot: "S",
          name: "Scheduled for a start window",
          state: "#c8f52a",
        },
        {
          slot: "D",
          name: "Drafted before publishing",
        },
        {
          slot: "E",
          name: "Ended after its window closes",
        },
      ],
    },
  });
}
