import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "jezpuguxudlnwdkkewnl.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  // Fix workspace root detection
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
