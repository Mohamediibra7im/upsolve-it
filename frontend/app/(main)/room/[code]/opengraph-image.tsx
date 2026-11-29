import { ogImage } from "@/lib/og";

export const alt = "Shared training room | Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const badge = /^[a-z0-9]{8}$/i.test(code) ? code.toUpperCase() : "ROOM";
  return ogImage({
    eyebrow: "Training room",
    title: ["Step into", "the room."],
    panel: {
      label: "Shared training session",
      value: badge,
      rows: [
        {
          slot: "1",
          name: "Same problem set for everyone",
          state: "#c8f52a",
        },
        {
          slot: "2",
          name: "One shared clock on the wall",
          value: "live",
        },
        {
          slot: "3",
          name: "Live standings as problems fall",
          state: "solved",
        },
        {
          slot: "4",
          name: "End together by vote, or leave solo",
        },
      ],
    },
  });
}
