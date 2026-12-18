import type { NextConfig } from "next";

const mediaPort = process.env.MEDIA_SERVER_PORT || "4000";

const nextConfig: NextConfig = {
  // /convert is handled by the media server (scripts/media-server.ts), which
  // only listens on this machine.
  async rewrites() {
    return [
      {
        source: "/convert",
        destination: `http://127.0.0.1:${mediaPort}/convert`,
      },
    ];
  },
  experimental: {
    // Converting a long video takes minutes; Next.js would otherwise give up
    // on the media server after 30 seconds.
    proxyTimeout: 15 * 60 * 1000,
  },
  poweredByHeader: false,
};

export default nextConfig;
