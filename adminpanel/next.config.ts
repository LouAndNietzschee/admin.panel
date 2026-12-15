import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Google Play (TWA) alan adı doğrulaması: Android bu dosyayı /.well-known altında arar
  async rewrites() {
    return [{ source: "/.well-known/assetlinks.json", destination: "/assetlinks.json" }];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
