import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root so Turbopack ignores stray lockfiles in parent
  // directories outside this project.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
