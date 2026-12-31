import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@nienke/ui"],
  cacheComponents: true,
  typedRoutes: true,
  images: {
    remotePatterns: [
      new URL("https://assets.hardcover.app/**"),
      { protocol: "https", hostname: "covers.openlibrary.org" },
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "books.google.com" },
    ],
  },
  async redirects() {
    return [
      { source: "/recs", destination: "/discover", permanent: true },
      {
        source: "/discover/for-you",
        destination: "/discover",
        permanent: false,
      },
      { source: "/recent", destination: "/discover", permanent: true },
      { source: "/discover/new", destination: "/discover", permanent: true },
      {
        source: "/up-next",
        destination: "/discover#to-read",
        permanent: false,
      },
      { source: "/genres/:path*", destination: "/stats", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
