import {
  photoCacheControl,
  profileImageSrc,
  trustedImageUrl,
} from "../profile-image";
import { fetchProfileImage } from "../profile-image-fetch";

const image = "https://userpic.codeforces.org/422/avatar/2b5dbe87f0d859a2.jpg";
const jpeg = new Uint8Array([255, 216, 255, 224, 0, 16]);
function upstream(
  bytes = jpeg,
  type = "image/jpeg",
  status = 200,
  length?: number,
) {
  let sent = false;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (key: string) =>
        key === "content-type"
          ? type
          : key === "content-length" && length !== undefined
            ? String(length)
            : null,
    },
    body: {
      cancel: jest.fn(async () => {}),
      getReader: () => ({
        read: jest.fn(async () =>
          sent
            ? { done: true }
            : ((sent = true), { done: false, value: bytes }),
        ),
        cancel: jest.fn(async () => {}),
      }),
    },
  } as unknown as Response;
}
it("canonicalizes only trusted Codeforces image URLs", () => {
  expect(trustedImageUrl(image.replace("https:", "http:"))).toBe(image);
  expect(profileImageSrc(image)).toBe(
    "/api/profile-image?url=" + encodeURIComponent(image),
  );
  expect(profileImageSrc("/images/default-avatar.jpg")).toBe(
    "/images/default-avatar.jpg",
  );
  for (const value of [
    "https://evil.example/a.jpg",
    "https://userpic.codeforces.org.evil.example/422/avatar/a.jpg",
    "https://userpic.codeforces.org@127.0.0.1/422/avatar/a.jpg",
    "https://userpic.codeforces.org:444/422/avatar/a.jpg",
    image + "?redirect=http://127.0.0.1",
    image + "#test",
    "https://userpic.codeforces.org/422/avatar/a.svg",
    "file:///etc/passwd",
  ])
    expect(trustedImageUrl(value)).toBeNull();
});
it("accepts GitHub photos by account number only, at one size", () => {
  const photo = "https://avatars.githubusercontent.com/u/583231?s=160";
  expect(
    trustedImageUrl("https://avatars.githubusercontent.com/u/583231?v=4"),
  ).toBe(photo);
  expect(trustedImageUrl(photo)).toBe(photo);
  for (const value of [
    "https://avatars.githubusercontent.com/in/583231",
    "https://avatars.githubusercontent.com/u/583231/../../x",
    "https://avatars.githubusercontent.com.evil.example/u/583231",
    "https://github.com/octocat.png",
  ])
    expect(trustedImageUrl(value)).toBeNull();
});
it("lets a browser keep a photo for good only when a new one gets a new address", () => {
  for (const kept of [image, image.replace("avatar", "title")])
    expect(photoCacheControl(kept)).toBe("public, max-age=31536000, immutable");
  // these addresses stay the same when the picture changes
  for (const reused of [
    "https://userpic.codeforces.org/no-avatar.jpg",
    "https://userpic.codeforces.org/no-title.jpg",
    "https://avatars.githubusercontent.com/u/583231?s=160",
  ])
    expect(photoCacheControl(reused)).toMatch(/^public, max-age=86400,/);
});
it("fetches verified image bytes without cookies or redirects", async () => {
  const fetcher = jest.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) => upstream(),
  );
  await expect(fetchProfileImage(image, fetcher)).resolves.toEqual({
    bytes: jpeg,
    contentType: "image/jpeg",
  });
  expect(fetcher).toHaveBeenCalledWith(
    image,
    expect.objectContaining({
      redirect: "error",
      cache: "no-store",
      signal: expect.anything(),
    }),
  );
  expect(fetcher.mock.calls[0][1]).not.toHaveProperty("headers");
});
it("rejects untrusted hosts before issuing any request", async () => {
  const fetcher = jest.fn();
  await expect(
    fetchProfileImage("http://127.0.0.1/secret", fetcher),
  ).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});
it.each([
  ["upstream error", () => upstream(jpeg, "text/html", 503)],
  [
    "HTML disguised as an image",
    () => upstream(new TextEncoder().encode("<html>error</html>")),
  ],
  ["SVG", () => upstream(jpeg, "image/svg+xml")],
  [
    "oversized advertised image",
    () => upstream(jpeg, "image/jpeg", 200, 3_000_000),
  ],
  ["oversized streamed image", () => upstream(new Uint8Array(3_000_000))],
])("rejects %s instead of caching it", async (_, response) => {
  await expect(
    fetchProfileImage(
      image,
      jest.fn(async () => response()),
    ),
  ).rejects.toThrow();
});
