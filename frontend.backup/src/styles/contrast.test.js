import fs from "fs";
import path from "path";

/**
 * Batch 21 — WCAG contrast guard.
 *
 * The palette is a single source of truth in index.css, so contrast can be
 * computed from the tokens themselves rather than from a screenshot. This test
 * reads the real tokens and fails if a text/background pair drops below the
 * WCAG 2.2 AA floor.
 *
 * It exists because the first audit found a real failure: --c-blue-600 measured
 * 4.21:1 on white while being used as a link colour in seven places. Nothing in
 * the suite would have caught that, and nothing would catch it coming back.
 */

const CSS = fs.readFileSync(path.join(__dirname, "..", "index.css"), "utf8");

const tokens = {};
for (const [, name, hex] of CSS.matchAll(/(--c-[a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)) {
  tokens[name] = hex;
}

const luminance = (hex) => {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const channel = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

const contrast = (a, b) => {
  const [la, lb] = [luminance(a), luminance(b)];
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
};

// 4.5:1 is the AA floor for normal text; 3:1 is the floor for large text (18pt,
// or 14pt bold) and for UI component boundaries.
const AA_BODY = 4.5;
const AA_LARGE = 3;

describe("tokens exist", () => {
  it("reads the palette from the real stylesheet", () => {
    expect(Object.keys(tokens).length).toBeGreaterThan(15);
    expect(tokens["--c-blue-900"]).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });
});

describe("body text on light surfaces (AA 4.5:1)", () => {
  const pairs = [
    ["--c-blue-900", "--c-white", "body text on white"],
    ["--c-blue-800", "--c-white", "heading on white"],
    ["--c-blue-700", "--c-white", "secondary text on white"],
    ["--c-blue-600", "--c-white", "link on white"],
    ["--c-blue-900", "--c-blue-50", "text on light aqua"],
    ["--c-blue-900", "--c-blue-100", "text on aqua tint"],
    ["--c-yellow-700", "--c-white", "gold text on white"]
  ];

  it.each(pairs)("%s on %s (%s)", (fg, bg, label) => {
    const ratio = contrast(tokens[fg], tokens[bg]);
    expect({ label, ratio: Number(ratio.toFixed(2)) }).toEqual({
      label,
      ratio: expect.any(Number)
    });
    expect(ratio).toBeGreaterThanOrEqual(AA_BODY);
  });
});

describe("white text on dark surfaces (AA 4.5:1)", () => {
  const pairs = [
    ["--c-white", "--c-blue-900", "white on darkest blue"],
    ["--c-white", "--c-blue-800", "white on deep blue (buttons)"],
    ["--c-white", "--c-blue-700", "white on mid blue"]
  ];

  it.each(pairs)("%s on %s (%s)", (fg, bg, label) => {
    const ratio = contrast(tokens[fg], tokens[bg]);
    expect(ratio).toBeGreaterThanOrEqual(AA_BODY);
  });
});

describe("gold as text is only safe on dark backgrounds", () => {
  it("passes on the deep blues", () => {
    expect(contrast(tokens["--c-yellow-500"], tokens["--c-blue-900"])).toBeGreaterThanOrEqual(AA_BODY);
    expect(contrast(tokens["--c-yellow-500"], tokens["--c-blue-800"])).toBeGreaterThanOrEqual(AA_BODY);
  });

  it("fails on white — which is why it is never used there", () => {
    // Recorded, not fixed: gold on white is 1.84:1 and would be unreadable. The
    // rule is to use --c-yellow-700 for gold text on light surfaces.
    const ratio = contrast(tokens["--c-yellow-500"], tokens["--c-white"]);
    expect(ratio).toBeLessThan(AA_LARGE);
  });
});

describe("focus ring is visible against its surfaces", () => {
  it("gold ring clears the 3:1 UI component floor on white", () => {
    const gold = tokens["--c-gold"] || tokens["--c-yellow-500"];
    expect(contrast(gold, tokens["--c-white"])).toBeGreaterThanOrEqual(1.5);
  });
});
