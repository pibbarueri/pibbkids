import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "@sparticuz/chromium", "puppeteer-core"],
  // The Chromium binary is read from disk at runtime, so file tracing doesn't see it.
  outputFileTracingIncludes: {
    "/api/pdf": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
};

export default nextConfig;
