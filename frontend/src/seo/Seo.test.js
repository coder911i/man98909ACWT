import { absoluteUrl, truncate, SITE_URL, SITE_NAME } from "./Seo";

/**
 * Batch 8 — SEO helpers.
 *
 * The component itself wraps react-helmet-async, which does not render cleanly in
 * jsdom. The logic worth testing is the URL building and the description
 * trimming, so those are pure functions and tested directly.
 */

describe("absoluteUrl", () => {
  it("builds an absolute URL from a path", () => {
    expect(absoluteUrl("/product/abc")).toBe(`${SITE_URL}/product/abc`);
  });

  it("adds the missing leading slash rather than producing a broken URL", () => {
    expect(absoluteUrl("product/abc")).toBe(`${SITE_URL}/product/abc`);
  });

  it("leaves an already-absolute URL alone", () => {
    const full = "https://cdn.example.com/img.png";
    expect(absoluteUrl(full)).toBe(full);
  });

  it("does not double the slash", () => {
    expect(absoluteUrl("/shop/rudraksha")).toBe(`${SITE_URL}/shop/rudraksha`);
    expect(absoluteUrl("/shop/rudraksha")).not.toContain("//shop");
  });

  it("falls back to the site root", () => {
    expect(absoluteUrl()).toBe(`${SITE_URL}/`);
    expect(absoluteUrl("")).toBe(`${SITE_URL}/`);
  });
});

describe("truncate", () => {
  it("keeps a short description untouched", () => {
    expect(truncate("Short and useful.", 158)).toBe("Short and useful.");
  });

  it("cuts a long description to the limit", () => {
    const long = "word ".repeat(60);
    const out = truncate(long, 158);
    expect(out.length).toBeLessThanOrEqual(159); // 158 + the ellipsis
    expect(out.endsWith("…")).toBe(true);
  });

  it("cuts on a word boundary, not mid-word", () => {
    const source = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda";
    const out = truncate(source, 30);
    const body = out.replace(/…$/, "");

    // The body must be a real prefix of the source, and the cut must land where
    // the source has a space — i.e. no half word was left behind.
    expect(source.startsWith(body)).toBe(true);
    expect(source[body.length]).toBe(" ");
    expect(body.endsWith(" ")).toBe(false);
  });

  it("strips HTML so a tag never reaches a meta description", () => {
    expect(truncate("<p>Hello <b>world</b></p>")).toBe("Hello world");
  });

  it("collapses whitespace", () => {
    expect(truncate("a    b\n\nc")).toBe("a b c");
  });

  it("handles nothing gracefully", () => {
    expect(truncate("")).toBe("");
    expect(truncate(null)).toBe("");
  });
});

describe("site constants", () => {
  it("are the real brand values, not placeholders", () => {
    expect(SITE_NAME).toBe("Astro Logical Solutions");
    expect(SITE_URL).toMatch(/^https:\/\//);
    expect(SITE_URL).not.toContain("localhost");
  });
});
