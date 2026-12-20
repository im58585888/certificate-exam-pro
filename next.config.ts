import type { NextConfig } from "next";
import { OLD_LAB_REDIRECTS } from "./src/lib/lab/lessons";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://accounts.google.com https://checkout.stripe.com" },
];

const nextConfig: NextConfig = {
  // PGlite ships WASM and data files that must be loaded from node_modules at runtime, not bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  // The original six labs were replaced by lessons: send old links to the mission that covers the same ground.
  async redirects() {
    return [
      ...Object.entries(OLD_LAB_REDIRECTS).map(([slug, to]) => ({ source: `/lab/saa-c03/${slug}`, destination: `/lab/saa-c03/lesson/${to}`, permanent: true })),
      { source: "/lab/:exam/:slug((?!lesson$)[^/]+)", destination: "/lab", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
