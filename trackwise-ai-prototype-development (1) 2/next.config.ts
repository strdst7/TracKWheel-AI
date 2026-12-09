import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/risks", destination: "/api/risks" },
      { source: "/predict", destination: "/api/predict" },
    ];
  },
};

export default nextConfig;
