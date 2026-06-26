import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
  images: {
    // Imagens são proxied via /api/cases/:id/image — não preciso liberar host externo.
    remotePatterns: [],
  },
  // Konva pulls 'canvas' on the server; we never use it server-side.
  // face-landmarks-detection optionally imports @mediapipe/face_mesh; we use tfjs runtime.
  webpack(config, { isServer }) {
    config.resolve = config.resolve ?? {};
    config.resolve.alias = {
      ...(config.resolve.alias as Record<string, string | false>),
      canvas: false,
      "@mediapipe/face_mesh": false,
    };
    if (isServer) {
      config.externals = [
        ...((config.externals as unknown[]) ?? []),
        "canvas",
      ];
    }
    return config;
  },
  serverExternalPackages: ["@react-pdf/renderer", "sharp", "pg"],
};

export default nextConfig;
