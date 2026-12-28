import type { NextConfig } from "next";

// Every page reads live case data, so pages render per request.
// cacheComponents is left off until we move to a hosted database and
// decide what can safely be cached.
const nextConfig: NextConfig = {
  serverExternalPackages: [],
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
