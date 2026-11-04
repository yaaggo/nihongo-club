import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Avoid the child-process loader crash in the Windows development environment.
  ...(process.platform === "win32" ? { experimental: { turbopackPluginRuntimeStrategy: "workerThreads" as const } } : {}),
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
