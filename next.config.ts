import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Slice 9.9 — dev-mode performance tuning. `optimizePackageImports`
  // tree-shakes the named-export catalog of each listed package per
  // import-site, so a `import { Home, Users } from "lucide-react"`
  // call only pulls in two icon modules instead of the whole 1000+
  // icon catalog. Same idea for base-ui (large set of compound
  // primitives) and react-query (devtools + multiple sub-modules).
  // Net effect: smaller dev-time module graph → faster Turbopack
  // analysis pass → faster HMR.
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@base-ui/react",
      "@tanstack/react-query",
      "@tanstack/react-query-devtools",
    ],
  },
};

export default nextConfig;
