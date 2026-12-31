import type { NextConfig } from "next";

// Every page reads live case data, so pages render per request.
// cacheComponents is left off until we move to a hosted database and
// decide what can safely be cached.
const nextConfig: NextConfig = {
  serverExternalPackages: ["nodemailer"],
  experimental: {
    // Candidates upload up to five files of 5 MB each in one submit.
    serverActions: { bodySizeLimit: "30mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
