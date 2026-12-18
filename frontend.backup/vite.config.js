import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

/**
 * Vite build for Astro Logical Solutions (Batch 20).
 *
 * WHY THIS EXISTS
 * ---------------
 * `npm run build` could not complete under Create React App. Two separate
 * problems, documented in docs/BUILD_NOTES.md:
 *
 *   1. Webpack 5 falls back to WASM hashing (md4 is gone from modern OpenSSL),
 *      and that module failed to instantiate at all.
 *   2. Even with hashing fixed, Terser was the memory peak and the build died
 *      with a V8 heap OOM on a 1.9 GB container.
 *
 * Vite's production build is Rollup + esbuild: no webpack module graph held in
 * memory, no parallel Terser workers. It should fit comfortably where CRA did not.
 *
 * It also removes most of the 70 dependency findings from the frontend audit,
 * because the whole react-scripts tree leaves the picture.
 *
 * COMPATIBILITY
 * -------------
 * The application source is untouched. This file is the only new build input,
 * plus index.html at the project root which Vite requires.
 *
 * `process.env.REACT_APP_*` is kept working through `define`, so no page or
 * component had to be edited to change an environment variable name.
 */

const REACT_APP_ENV = {
  "process.env.REACT_APP_GA4_ID": JSON.stringify(process.env.REACT_APP_GA4_ID || ""),
  "process.env.REACT_APP_GOOGLE_CLIENT_ID": JSON.stringify(process.env.REACT_APP_GOOGLE_CLIENT_ID || ""),
  "process.env.REACT_APP_ENABLE_RUDRAKSHA_CALCULATOR": JSON.stringify(
    process.env.REACT_APP_ENABLE_RUDRAKSHA_CALCULATOR || ""
  ),
  // Some libraries read NODE_ENV directly; Vite does not define it for the browser.
  "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV || "production"),
  "process.env": "{}"
};

export default defineConfig({
  plugins: [react()],

  // CRA served from public/; Vite keeps the same URLs by using it as the public dir.
  publicDir: "public",

  define: REACT_APP_ENV,

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src")
    },
    // CRA resolves these without extensions; keep that behaviour.
    extensions: [".js", ".jsx", ".json"]
  },

  server: {
    port: 3000,
    open: false
  },

  build: {
    outDir: "build",
    // The app imports a handful of product videos through JS. Vite inlines small
    // assets as base64, which would bloat the bundle; CRA's 10 KB threshold is a
    // sensible one to keep.
    assetsInlineLimit: 10000,
    // No source maps by default: they were the largest single memory consumer in
    // the CRA build and they are not shipped to users.
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // Split the three heaviest concerns so a change to one does not bust the
        // cache for the others.
        manualChunks: {
          three: ["three"],
          vendor: ["react", "react-dom", "react-router-dom"]
        }
      }
    }
  }
});
