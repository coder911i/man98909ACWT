import { buildProductJsonLd } from "./structuredData";

/**
 * PRD Phase E — Review structured data, from real reviews only.
 *
 * Google requires a review body and an author for a Review to be valid. A review
 * missing either is skipped rather than padded with placeholder text: an invented
 * review in structured data is a manual-action risk, not a shortcut.
 */

const baseProduct = {
  id: "p1",
  name: "5 Mukhi Rudraksha",
  slug: "5-mukhi-rudraksha",
  price: "1200.00",
  currency: "INR",
  availability: "in_stock",
  url: "https://astrologicalsolutions.in/product/5-mukhi-rudraksha",
  // The builder returns null without an image, because a Product schema with no
  // image is not valid for a rich result.
  images: [{ imageUrl: "/uploads/rudraksha-5m.jpg", isPrimary: true }]
};

const review = (over = {}) => ({
  rating: 5,
  comment: "Exactly as described.",
  authorName: "Customer",
  createdAt: "2026-12-01T10:00:00.000Z",
  ...over
});

describe("review structured data (PRD Phase E)", () => {
  it("emits a Review for a real review", () => {
    const data = buildProductJsonLd({ ...baseProduct, reviews: [review()] });

    expect(Array.isArray(data.review)).toBe(true);
    expect(data.review).toHaveLength(1);
    expect(data.review[0]["@type"]).toBe("Review");
    expect(data.review[0].reviewBody).toBe("Exactly as described.");
    expect(data.review[0].author.name).toBe("Customer");
    expect(data.review[0].reviewRating.ratingValue).toBe(5);
  });

  it("skips a review with no body rather than inventing one", () => {
    const data = buildProductJsonLd({
      ...baseProduct,
      reviews: [review({ comment: "" }), review({ comment: "   " })]
    });
    expect(data.review).toBeUndefined();
  });

  it("skips a review with no author", () => {
    const data = buildProductJsonLd({ ...baseProduct, reviews: [review({ authorName: "" })] });
    expect(data.review).toBeUndefined();
  });

  it("skips a review with a rating outside 1-5", () => {
    const data = buildProductJsonLd({
      ...baseProduct,
      reviews: [review({ rating: 0 }), review({ rating: 6 }), review({ rating: "five" })]
    });
    expect(data.review).toBeUndefined();
  });

  it("keeps the valid ones and drops the invalid ones", () => {
    const data = buildProductJsonLd({
      ...baseProduct,
      reviews: [review(), review({ comment: "" }), review({ authorName: "Second" })]
    });

    expect(data.review).toHaveLength(2);
    expect(data.review.map((r) => r.author.name)).toEqual(["Customer", "Second"]);
  });

  it("caps the list — Google ignores the rest and it bloats the page", () => {
    const many = Array.from({ length: 25 }, (_, i) => review({ authorName: `C${i}` }));
    const data = buildProductJsonLd({ ...baseProduct, reviews: many });
    expect(data.review).toHaveLength(10);
  });

  it("says nothing about reviews when there are none", () => {
    const data = buildProductJsonLd({ ...baseProduct, reviews: [] });
    expect(data.review).toBeUndefined();
  });

  it("accepts a nested user name when authorName is absent", () => {
    const data = buildProductJsonLd({
      ...baseProduct,
      reviews: [review({ authorName: undefined, user: { name: "Nested Name" } })]
    });
    expect(data.review[0].author.name).toBe("Nested Name");
  });
});
