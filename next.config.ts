import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bundle mock fixtures for server routes in Milestone 2+, while explicitly
  // keeping fixtures/ground_truth.json out of the deployed app bundle.
  outputFileTracingIncludes: {
    "/api/**/*": ["./fixtures/**/*"],
  },
  outputFileTracingExcludes: {
    "/api/**/*": ["./fixtures/ground_truth.json"],
  },
};

export default nextConfig;
