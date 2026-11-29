import { ogImage } from "@/lib/og";

export const alt = "Admin user management | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogImage({
    eyebrow: "Admin · Users",
    title: ["Manage", "accounts."],
    panel: {
      label: "Directory and roles",
      value: "Users",
      rows: [
        {
          slot: "1",
          name: "Search by handle or username",
        },
        {
          slot: "2",
          name: "Filter by Codeforces rank",
          state: "#c8f52a",
        },
        {
          slot: "3",
          name: "Sync ratings with Codeforces",
          state: "solved",
        },
        {
          slot: "4",
          name: "Manage admin roles and accounts",
        },
      ],
    },
  });
}
