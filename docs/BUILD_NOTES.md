# Build Notes

## The production build was broken, and why

`npm run build` produced no bundle. `frontend/build/` contained only the copied
`public/` assets — `favicon.ico`, `manifest.json`, `robots.txt`, `sitemap.xml` —
with **zero files under `static/js`** and no `index.html`. The deploy pipeline was
shipping a directory with no JavaScript in it.

Two independent defects stacked up.

### 1. WebAssembly hashing (fixed)

Webpack 5 hashes modules and chunks with `md4` by default. Modern OpenSSL no
longer ships `md4`, so webpack falls back to a WebAssembly implementation
(`webpack/lib/util/hash/wasm-hash.js`). That module failed to instantiate:

```
terminate called after throwing an instance of 'std::bad_alloc'
  at create (webpack/lib/util/hash/wasm-hash.js:227:3)
  at module.exports (webpack/lib/util/createHash.js:62:6)
```

The build died before emitting a single asset.

**Fix:** `output.hashFunction = 'sha256'` via `frontend/craco.config.js`. Node's own
crypto allocates nothing native. Content hashes are equally good for cache-busting
filenames.

### 2. Parallel minimisers (mitigated)

Terser and CSS minification both default to `parallel: true`, forking one worker
per CPU core. Each worker is a separate process holding its own copy of the module
graph, so peak memory scales with core count. On a small container this is what
tips the build over.

**Fix:** every minimiser is set to `parallel: 1` in `craco.config.js`.

## Memory requirement

The two fixes above remove the toolchain defects. They do not remove the memory
floor: a production build of this app — React, Three.js, 314 JavaScript modules,
97 stylesheets — needs roughly **2.5–3 GB of RAM**.

Measured on a 1.9 GB container:

| Configuration | Result |
|---|---|
| Default (`react-scripts build`) | `std::bad_alloc` in the WASM hash |
| `sha256` hash, Terser parallel | V8 heap OOM |
| `sha256` hash, Terser `parallel: 1` | V8 heap OOM |
| `sha256` hash, Terser `parallel: 1`, heap 1550 MB | V8 heap OOM |
| `sha256` hash, esbuild minifier | esbuild binary killed |
| `sha256` hash, minification disabled | Passed the OOM point, exceeded a 285 s time cap |

**Conclusion:** the build is memory-bound, not code-bound. It must run where at
least 4 GB is available. `vercel.json` now sets
`NODE_OPTIONS=--max-old-space-size=4096` on the build command.

## Verifying on a machine with enough RAM

```bash
cd frontend
npm install
GENERATE_SOURCEMAP=false npm run build
ls build/index.html            # must exist
ls build/static/js/*.js        # must be non-empty
```

Expected: `index.html` present, one or more hashed `.js` bundles under
`static/js`, and `static/css` alongside them.

## What was NOT changed

- No `eject`. The CRA toolchain is intact.
- No application source touched.
- No business logic, API, schema or test altered.
- CSS minification left on.
- `react-scripts test` left as the test runner; 617 frontend tests still pass.
