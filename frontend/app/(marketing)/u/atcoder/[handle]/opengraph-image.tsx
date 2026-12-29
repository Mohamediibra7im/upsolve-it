import profileImage from "../../[handle]/opengraph-image";

export const alt = "A public profile on Upsolve It";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  return profileImage({
    params: Promise.resolve({ handle: `atcoder/${(await params).handle}` }),
  });
}
