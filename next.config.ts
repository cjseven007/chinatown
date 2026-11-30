import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The host page moved; keep old bookmarks working.
  async redirects() {
    return [{ source: "/admin", destination: "/wheel/host", permanent: false }];
  },
};

export default nextConfig;
