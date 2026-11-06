import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // As imagens de public/images quase nunca mudam: o navegador as reutiliza por um dia (e revalida em segundo plano por mais uma semana)
  // em vez de perguntar ao servidor a cada página. Ao trocar uma imagem, use um nome novo.
  async headers() {
    return [{ source: '/images/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] }];
  },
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
