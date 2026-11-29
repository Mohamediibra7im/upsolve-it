import { ogImage } from "@/lib/og";

export const alt = "Weekly upsolve reminder emails — Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Weekly upsolve reminder",
    title: ["One email", "a week."],
    panel: {
      label: "When problems are waiting",
      value: "Weekly",
      rows: [
        {
          slot: "1",
          name: "Confirm your reminder email",
          state: "solved",
        },
        {
          slot: "2",
          name: "Sent once a week while owed",
          value: "at most 1",
        },
        {
          slot: "3",
          name: "Nothing sent when queue is clear",
          state: "#c8f52a",
        },
        {
          slot: "4",
          name: "Stop reminders anytime in one click",
        },
      ],
    },
  });
}
