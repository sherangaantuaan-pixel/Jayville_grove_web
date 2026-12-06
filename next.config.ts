import type { NextConfig } from "next";
import widths from "./src/lib/image-widths.json";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  // Database drivers stay as Node packages (PGlite ships WASM; postgres.js uses sockets).
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  images: {
    // All images are pre-optimised to WebP at build time; the loader maps to those static files.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: widths.filter((w) => w >= 640),
    imageSizes: widths.filter((w) => w < 640),
    qualities: [70, 75, 80, 90],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // Pre-generated images: cache for 30 days in browsers and CDNs, refresh in the background.
        source: "/img/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }],
      },
      {
        source: "/og/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
