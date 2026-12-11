import { defineConfig } from "vite";

// base "./" so the built site works from any folder (GitHub Pages project
// pages live under /<repo>/, Vercel at the root).
export default defineConfig({
  base: "./",
  build: { outDir: "dist", target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
});
