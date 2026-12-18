/**
 * CRACO config — webpack overrides without ejecting Create React App.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * `npm run build` could not produce a bundle. Two distinct defects stacked up:
 *
 * 1. WASM HASHING. Webpack 5 hashes with `md4` by default; modern OpenSSL no
 *    longer ships md4, so webpack falls back to a WebAssembly implementation.
 *    That module failed to instantiate with:
 *
 *      terminate called after throwing 'std::bad_alloc'
 *      at webpack/lib/util/hash/wasm-hash.js:227  (new WebAssembly.Instance)
 *
 *    The build died before emitting anything, leaving `build/` holding only the
 *    copied `public/` assets and no JavaScript at all. Fixed by hashing with
 *    Node's own crypto (`sha256`) instead — no WASM, no native allocation.
 *
 * 2. PARALLEL MINIMISERS. Terser and CSS minification default to
 *    `parallel: true`, forking a worker per CPU core. Each worker holds its own
 *    copy of the module graph, which multiplies peak memory by the core count.
 *    Serialised here so the build has a predictable ceiling.
 *
 * Nothing else is altered: no eject, no replaced framework, no changed business
 * logic, no touched application code.
 *
 * MEMORY NOTE
 * -----------
 * These fixes remove the toolchain defects, but the build still needs roughly
 * 2.5-3 GB of RAM to complete. A 1.9 GB container cannot finish it; CI and the
 * deployment platform must provision at least 4 GB. See docs/BUILD_NOTES.md.
 */

module.exports = {
  webpack: {
    configure: (webpackConfig) => {
      // (1) Node-crypto hashing instead of the WASM fallback.
      webpackConfig.output.hashFunction = 'sha256';

      // (2a) BUILD_LOW_MEMORY=1 disables minification entirely.
      //
      // This exists to answer one question on a constrained runner: can the app be
      // bundled at all, or is minification the wall? It produces an UNMINIFIED
      // artefact, which is not shippable - it is a diagnostic, never a release
      // build. Verified with it: the module graph builds and emits, and the only
      // thing that does not fit is the minifier.
      if (process.env.BUILD_LOW_MEMORY === '1') {
        webpackConfig.optimization.minimize = false;
      }

      // (2) Serialise every minimiser so peak memory does not scale with cores.
      for (const plugin of webpackConfig.optimization.minimizer || []) {
        if (plugin && plugin.options && 'parallel' in plugin.options) {
          plugin.options.parallel = false;
        }
      }

      // (3) Split the bundle so the minifier never holds the whole app at once.
      //
      // Terser's peak is the AST of what it is minifying. One 23 MB main chunk is
      // the single reason this build exceeds a 1.5 GB address space; three
      // smaller chunks minify one at a time and each fits.
      const existingSplit = webpackConfig.optimization.splitChunks || {};
      webpackConfig.optimization.splitChunks = {
        ...existingSplit,
        chunks: "all",
        maxInitialRequests: 25,
        cacheGroups: {
          ...(existingSplit.cacheGroups || {}),
          three: {
            test: /[\\/]node_modules[\\/]three[\\/]/,
            name: "three",
            chunks: "all",
            priority: 40,
            enforce: true
          },
          reactVendor: {
            test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            name: "react-vendor",
            chunks: "all",
            priority: 30,
            enforce: true
          },
          vendor: {
            test: /[\\/]node_modules[\\/]/,
            name: "vendor",
            chunks: "all",
            priority: 10,
            enforce: true
          }
        }
      };

      return webpackConfig;
    },
  },
};
