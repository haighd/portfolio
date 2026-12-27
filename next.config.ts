import type { NextConfig } from "next";

const securityHeaders = [
  // Browsers remember this for a year. Subdomains are left out on purpose.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  redirects: async () => [
    {
      source: "/:path*",
      has: [{ type: "host", value: "www\\.danalytics\\.info" }],
      destination: "https://danalytics.info/:path*",
      permanent: true,
    },
    {
      source: "/projects/momentum-trader",
      destination: "/projects",
      permanent: true,
    },
    // Saved link previews still ask for these pictures under their old names
    {
      source: "/api/og/posts-tagged-nextjs.png",
      destination: "/api/og/posts-tagged-next-js.png",
      permanent: true,
    },
    {
      source: "/api/og/posts-tagged-tailwindcss.png",
      destination: "/api/og/posts-tagged-tailwind-css.png",
      permanent: true,
    },
    // Not permanent, so these can become real pages later
    {
      source: "/resume",
      destination: "/static/dan-haight-resume.pdf",
      permanent: false,
    },
    { source: "/rss", destination: "/feed.xml", permanent: false },
  ],
  turbopack: {
    root: process.cwd(),
  },
  webpack: (config) => {
    config.plugins.push(new VeliteWebpackPlugin());
    return config;
  },
};

class VeliteWebpackPlugin {
  static started = false;
  apply(compiler: { options: { mode: string }; hooks: { beforeCompile: { tapPromise: (name: string, fn: () => Promise<void>) => void } } }) {
    compiler.hooks.beforeCompile.tapPromise("VeliteWebpackPlugin", async () => {
      if (VeliteWebpackPlugin.started) return;
      VeliteWebpackPlugin.started = true;
      const dev = compiler.options.mode === "development";
      const { build } = await import("velite");
      await build({ watch: dev, clean: !dev });
    });
  }
}

export default nextConfig;
