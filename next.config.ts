import type { NextConfig } from "next";

const pages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  ...(pages
    ? {
        output: "export",
        basePath: "/text2erp",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {
        serverExternalPackages: ["@electric-sql/pglite", "pg"],
      }),
};

export default nextConfig;
