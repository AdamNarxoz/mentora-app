import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Baked in at build time: Netlify sets NETLIFY=true during the build, but not always at runtime.
  env: { MENTORA_BUILT_ON_NETLIFY: process.env.NETLIFY === "true" ? "1" : "" },
  images: { unoptimized: true },
  serverExternalPackages: ["mammoth", "@keep-lts/xlsx"],
  experimental: { serverActions: { bodySizeLimit: "30mb" } },
};

export default nextConfig;
