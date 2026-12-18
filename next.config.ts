import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  serverExternalPackages: ["mammoth", "@keep-lts/xlsx"],
  experimental: { serverActions: { bodySizeLimit: "30mb" } },
};

export default nextConfig;
