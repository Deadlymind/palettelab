import type { NextConfig } from "next";

/** Everything happens in the browser, so the site is plain files: `next build` writes them to `out/`. */
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
