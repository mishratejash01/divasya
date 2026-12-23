import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Let phones on the same Wi-Fi load the dev server (dev only; no effect in production).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  // Pin the workspace root — stray parent lockfiles confuse Next's inference.
  turbopack: { root: __dirname },
  // sweph is a native addon (.node) — never bundle it; let it load at runtime on
  // the Node serverless runtime. astronomy-engine (pure JS) is the fallback tier
  // if the addon can't load in a given environment, so the engine never fails.
  serverExternalPackages: ["sweph", "geo-tz"],
  // The dynamic import of sweph is not statically traceable, so force its native
  // prebuild + ephe data into the serverless function bundle. ./ephe holds the
  // Swiss Ephemeris data files (sepl/semo/seas_18.se1, 1800–2400 CE, built by
  // Astrodienst from NASA JPL DE441); with them present the provider runs at
  // full SWIEPH precision instead of the Moshier fallback.
  outputFileTracingIncludes: {
    "/api/**": ["./node_modules/.pnpm/sweph@*/node_modules/sweph/**", "./ephe/**"],
    // the PDF reports' fonts and logo, read from disk at runtime (lib/reports/pdf-kit.ts)
    "/api/report/**": ["./assets/fonts/**", "./public/brand/divasya-wordmark-ink.png"],
    "/api/kundli-report/**": ["./assets/fonts/**", "./public/brand/divasya-wordmark-ink.png"],
  },
};

export default nextConfig;
