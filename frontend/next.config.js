/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  compress: true,
  reactStrictMode: true,
  poweredByHeader: false,
  // The container's files are read-only to this process, so the page cache
  // stays in memory. Without this, every write fails and logs an error.
  experimental: { isrFlushToDisk: false },
  // ponytail: silences "inferred workspace root" warning from orphaned parent lockfile
  turbopack: {
    root: __dirname,
  },
  // In production the API is private: this server forwards /api/* to it, so
  // the browser only talks to one origin. Unset locally, where the browser
  // calls the API directly via NEXT_PUBLIC_API_BASE_URL. Routes defined in
  // app/api take precedence over this rewrite.
  async rewrites() {
    const api = process.env.API_INTERNAL_URL;
    return api
      ? [{ source: "/api/:path*", destination: `${api}/api/:path*` }]
      : [];
  },
  // Share images are pictures, not pages: crawlable for link previews, never
  // listed as search results (Search Console flagged /opengraph-image).
  async headers() {
    // matches /opengraph-image and every nested one, hash suffix included
    return [
      {
        source: "/:path*/opengraph-image(.*)",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async redirects() {
    // Pages removed in the 2026-11-23 redesign that search results and old
    // links still point to. First match wins: specific /help pages come
    // before the /help catch-all.
    const removed = {
      "/help/faq": "/faq",
      "/help/support": "/contact",
      "/help/:path*": "/how-it-works",
      "/docs": "/how-it-works",
      "/suggestions": "/contact",
      "/report": "/contact",
      "/roadmap/:path*": "/ladder",
      "/levels": "/ladder",
      "/leaderboard": "/",
      "/community": "/",
      "/whats-new": "/",
    };
    return [
      {
        source: "/admin",
        destination: "/admin/dashboard",
        permanent: true,
      },
      ...Object.entries(removed).map(([source, destination]) => ({
        source,
        destination,
        permanent: true,
      })),
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "userpic.codeforces.org",
      },
    ],
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
      };
      // Ignore optional drizzle-orm dependency pulled in by rate-limiter-flexible
      config.resolve.alias = {
        ...config.resolve.alias,
        "drizzle-orm": false,
      };
    }
    return config;
  },
};

module.exports = nextConfig;
