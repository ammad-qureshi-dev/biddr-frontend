import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// The browser calls the API through this app at /api/*, and Next proxies it to the backend
// monolith. Keeping the backend same-origin makes the auth cookie first-party: frontend and backend
// live on different onrender.com subdomains, which browsers treat as separate sites (third-party
// cookies). Rewrites are fixed at build time, so the backend URL is a build-time variable.
// API_GATEWAY_URL / NEXT_PUBLIC_API_BASE_URL are the pre-monolith names, kept so existing deploy
// settings keep working.
const apiUrl = (
  process.env.API_URL ??
  process.env.API_GATEWAY_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL
)?.replace(/\/+$/, "");

if (!apiUrl) {
  throw new Error(
    "API_URL is not set. Local dev reads it from .env.development; production builds " +
      "need it in the build environment (CI variable, Docker build arg, or .env.production.local). " +
      "See .env.example.",
  );
}

const nextConfig: NextConfig = {
  reactStrictMode: false,

  // Self-contained server in .next/standalone (used by the Dockerfile); `next start` still works.
  output: "standalone",

  // Pin the project root. Without this, a stray lockfile in a parent directory makes Next infer
  // the wrong workspace root, which breaks dev file-watching and nests the standalone output.
  turbopack: {
    root: path.join(__dirname),
  },

  poweredByHeader: false,

  // lib/client-config.server.ts calls the backend directly from the server. Inlined at build time
  // so it always matches the rewrite below. Only server code reads it.
  env: { API_URL: apiUrl },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },

  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/:path*` }];
  },
};

export default nextConfig;
