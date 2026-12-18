import { buildArticleJsonLd } from "./structuredData";

/**
 * Batch 24 — Article structured data for blog posts.
 *
 * The brief lists Article among the required schemas and nothing produced it.
 * The rule throughout this codebase is that structured data only ever states what
 * the row actually contains, so most of these tests are about what is NOT emitted.
 */

const post = {
  title: "How to Choose a Rudraksha",
  slug: "how-to-choose-a-rudraksha",
  metaDescription: "A practical guide to picking the right mukhi.",
  imageUrl: "/uploads/rudraksha.jpg",
  publishedAt: "2026-11-01T09:00:00.000Z",
  authorName: "Pandit Sharma"
};

describe("buildArticleJsonLd", () => {
  it("emits a valid Article for a real post", () => {
    const data = buildArticleJsonLd(post);
    expect(data["@type"]).toBe("Article");
    expect(data.headline).toBe("How to Choose a Rudraksha");
    expect(data.url).toContain("/blog/how-to-choose-a-rudraksha");
    expect(data.datePublished).toBe("2026-11-01T09:00:00.000Z");
    expect(data.author.name).toBe("Pandit Sharma");
  });

  it("returns null when there is no headline", () => {
    // An Article without a headline is invalid, not merely incomplete.
    expect(buildArticleJsonLd({})).toBeNull();
    expect(buildArticleJsonLd({ title: "   " })).toBeNull();
    expect(buildArticleJsonLd(null)).toBeNull();
  });

  it("falls back to the organisation when no author is recorded", () => {
    const data = buildArticleJsonLd({ title: "No author" });
    expect(data.author["@type"]).toBe("Organization");
    expect(data.author.name).toMatch(/Astro Logical Solutions/);
  });

  it("does not invent a date", () => {
    const data = buildArticleJsonLd({ title: "Undated" });
    expect(data.datePublished).toBeUndefined();
    expect(data.dateModified).toBeUndefined();
  });

  it("ignores an unparseable date rather than emitting Invalid Date", () => {
    const data = buildArticleJsonLd({ title: "Bad date", publishedAt: "not-a-date" });
    expect(data.datePublished).toBeUndefined();
  });

  it("omits the image when the post has none", () => {
    const data = buildArticleJsonLd({ title: "No image" });
    expect(data.image).toBeUndefined();
  });

  it("makes the image absolute, since a relative URL is not valid here", () => {
    const data = buildArticleJsonLd(post);
    expect(data.image[0]).toMatch(/^https:\/\//);
  });

  it("strips HTML out of the description", () => {
    const data = buildArticleJsonLd({ title: "T", metaDescription: "<p>Hello <b>there</b></p>" });
    expect(data.description).toBe("Hello there");
  });

  it("caps the headline, because search results truncate it anyway", () => {
    const data = buildArticleJsonLd({ title: "x".repeat(300) });
    expect(data.headline.length).toBeLessThanOrEqual(110);
  });

  it("always names a publisher", () => {
    const data = buildArticleJsonLd(post);
    expect(data.publisher.name).toMatch(/Astro Logical Solutions/);
  });
});
