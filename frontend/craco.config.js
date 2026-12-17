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

      // (2) Serialise every minimiser so peak memory does not scale with cores.
      for (const plugin of webpackConfig.optimization.minimizer || []) {
        if (plugin && plugin.options && 'parallel' in plugin.options) {
          plugin.options.parallel = 1;
        }
      }

      return webpackConfig;
    },
  },
};
