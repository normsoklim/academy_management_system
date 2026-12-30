import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const apiProxyTarget = (process.env.API_PROXY_TARGET ?? "http://localhost:4000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // P2.6-03: a page made while the site runs stays in memory, which has a limit. On disk nothing would
  // remove it, so made-up course addresses could fill the server.
  experimental: { isrFlushToDisk: false },
  // The setting above also stops saving resized images, so each request would resize again. The logo
  // is the only image; it is stored small instead.
  images: { unoptimized: true },
  // T0.7: keep auth cookies same-origin in development by proxying /api/* to the backend.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiProxyTarget}/api/:path*` }];
  },
  // P2.6-03: no other site may show these pages in a frame, where a click could be tricked out of staff.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // No copy of a staff or account page may stay in the browser after logout.
      ...["/admin/:path*", "/:locale(en|km)/account/:path*", "/:locale(en|km)/learn/:path*"].map(
        (source) => ({
          source,
          headers: [{ key: "Cache-Control", value: "private, no-store" }],
        }),
      ),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
