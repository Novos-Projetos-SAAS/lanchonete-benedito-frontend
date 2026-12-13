import type { NextConfig } from "next";
import { resolveApiConnection } from "./src/lib/api-url";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const apiConnection = resolveApiConnection(
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333/api/v1",
  siteUrl,
  process.env.NEXT_PUBLIC_API_SAME_ORIGIN === "true",
);
const siteHost = siteUrl && URL.canParse(siteUrl) ? new URL(siteUrl).hostname : undefined;

function monitoredPolicy() {
  const development = process.env.NODE_ENV === "development";
  const api = URL.canParse(apiConnection.apiBase) ? new URL(apiConnection.apiBase) : null;
  const connect = ["'self'"];
  if (api && ["https:", "http:"].includes(api.protocol)) {
    connect.push(api.origin, api.origin.replace(/^http/, "ws"));
  }
  if (development) connect.push("ws://localhost:*", "ws://127.0.0.1:*");
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connect.join(" ")}`,
  ].join("; ");
}

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  poweredByHeader: false,
  reactStrictMode: true,
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1", ...(siteHost?.endsWith(".trycloudflare.com") ? [siteHost] : [])],
  // Preserva /socket.io/ no handshake do Engine.IO.
  skipTrailingSlashRedirect: apiConnection.rewrites.length > 0,
  async rewrites() {
    return apiConnection.rewrites;
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "Content-Security-Policy-Report-Only", value: monitoredPolicy() },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }];
  },
};

export default nextConfig;
