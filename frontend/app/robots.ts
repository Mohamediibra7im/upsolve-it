import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Every mix of filters on /problems is another address, and each problem
      // carries them on: without this a crawler never reaches the end.
      disallow: ["/api/", "/problems?", "/problems/*?"],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
    host: SITE_URL,
  };
}
