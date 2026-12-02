import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    sheet: { stale: 60, revalidate: 300, expire: 3600 },
    panel: { stale: 5, revalidate: 20, expire: 600 },
  },
  experimental: { optimizePackageImports: ["lucide-react", "recharts"] },
};

export default nextConfig;
