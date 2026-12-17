import fs from "fs";
import path from "path";

/**
 * Guard against committed merge-conflict markers.
 *
 * WHY THIS EXISTS
 * ---------------
 * A Vercel production build failed with:
 *
 *   src/pages/Home/Home.js  Syntax error: Unexpected token (10:1)
 *
 * The cause was not a coding mistake. Commit 57a18ab, a merge on a parallel
 * branch, committed the conflict markers themselves:
 *
 *   <<<<<<< HEAD
 *   import CinematicHero ...
 *   =======
 *   >>>>>>> origin/main
 *
 * Every test suite passed on that commit because none of them parse the source
 * for markers - the app only broke when the bundler read the file. A build is the
 * most expensive place to discover this, so it is checked here instead.
 */

const ROOT = path.resolve(__dirname);
const SKIP = new Set(["node_modules", "build", "coverage", ".git"]);
const EXTENSIONS = [".js", ".jsx", ".css", ".json"];

const walk = (dir, files = []) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (EXTENSIONS.includes(path.extname(entry.name))) files.push(full);
  }
  return files;
};

// Anchored to the start of a line, which is how git writes them. A line like
// "const x = '======='" inside a string must not trip this.
const MARKER = /^(<{7} |={7}$|>{7} )/m;

describe("no committed merge-conflict markers", () => {
  const files = walk(ROOT);

  it("scans the whole source tree", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("finds none in any source file", () => {
    const offenders = files.filter((file) => MARKER.test(fs.readFileSync(file, "utf8")));
    expect(offenders.map((f) => path.relative(ROOT, f))).toEqual([]);
  });
});
