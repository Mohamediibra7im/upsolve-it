import fs from "node:fs";
import path from "node:path";
import {
  NO_INDEX_ROBOTS,
  PUBLIC_PAGES,
  SITE_NAME,
  SITE_URL,
  appPageMetadata,
  publicPageMetadata,
} from "../seo";

describe("publicPageMetadata", () => {
  // Every other public page has an opengraph-image.tsx beside it, which Next
  // adds by itself. The home page's image sits one level up, so it is named.
  it("names the share image on the home page", () => {
    const home = publicPageMetadata("/");
    const expected = [expect.objectContaining({ url: "/opengraph-image" })];
    expect(home.openGraph?.images).toEqual(expected);
    expect(home.twitter?.images).toEqual(expected);
  });

  it("leaves the other pages to the image beside them", () => {
    for (const path of Object.keys(PUBLIC_PAGES)) {
      if (path === "/") continue;
      expect(
        publicPageMetadata(path as "/faq").openGraph?.images,
      ).toBeUndefined();
    }
  });
});

describe("appPageMetadata", () => {
  it("sets Open Graph, Twitter and noindex tags for an app page", () => {
    const meta = appPageMetadata("/training", {
      title: "Training",
      description: "Build a focused practice session.",
    });
    // drawn once for the whole site, not again for every private page
    const images = [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: `Training | ${SITE_NAME}`,
      },
    ];
    expect(meta.title).toBe("Training");
    expect(meta.description).toBe("Build a focused practice session.");
    expect(meta.robots).toEqual(NO_INDEX_ROBOTS);
    expect(meta.openGraph).toEqual({
      title: `Training | ${SITE_NAME}`,
      description: "Build a focused practice session.",
      url: new URL("/training", SITE_URL).toString(),
      siteName: SITE_NAME,
      locale: "en_US",
      type: "website",
      images,
    });
    expect(meta.twitter).toEqual({
      card: "summary_large_image",
      title: `Training | ${SITE_NAME}`,
      description: "Build a focused practice session.",
      images,
    });
  });
});

describe("route opengraph-image coverage", () => {
  const appDir = path.resolve(__dirname, "../../app");
  // Routes that only redirect to another route do not render a page of their own.
  const redirectOnly = new Set(["(marketing)/home", "admin"]);

  function findPageDirs(dir: string, rel = ""): string[] {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const out: string[] = [];
    if (entries.some((e) => e.isFile() && e.name === "page.tsx")) {
      out.push(rel);
    }
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name !== "__tests__") {
        out.push(
          ...findPageDirs(
            path.join(dir, entry.name),
            rel ? `${rel}/${entry.name}` : entry.name,
          ),
        );
      }
    }
    return out;
  }

  it("gives every indexed screen its own opengraph-image.tsx, and no other", () => {
    const pageDirs = findPageDirs(appDir).filter((d) => !redirectOnly.has(d));
    expect(pageDirs.length).toBeGreaterThanOrEqual(30);
    for (const dir of pageDirs) {
      const ogFile =
        dir === "(marketing)"
          ? path.join(appDir, "opengraph-image.tsx")
          : path.join(appDir, dir, "opengraph-image.tsx");
      const page = fs.readFileSync(path.join(appDir, dir, "page.tsx"), "utf8");
      // a page that is not indexed names the site's main image instead; the
      // admin layout names it for all of its pages
      const own =
        !dir.startsWith("admin/") && !page.includes("appPageMetadata(");
      expect([dir, fs.existsSync(ogFile)]).toEqual([dir, own]);
    }
  });
});

