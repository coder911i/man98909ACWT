import {
  absoluteUrl,
  availabilityOf,
  buildProductJsonLd,
  buildBreadcrumbJsonLd,
  productBreadcrumbs,
  buildGraph,
} from "./structuredData";

const ORIGIN = "https://astrologicalsolutions.in";

const fullProduct = {
  id: "p-1",
  name: "5 Mukhi Rudraksha",
  slug: "5-mukhi-rudraksha",
  description: "<p>Natural Nepali bead, energised before dispatch.</p>",
  price: "1200.00",
  mrp: "1500.00",
  stockQuantity: 12,
  status: "active",
  material: "Rudraksha, red thread",
  origin: "Nepal",
  images: [
    { url: "/uploads/products/p-1/front.webp", isPrimary: true },
    { imageUrl: "https://cdn.example.com/p-1/back.webp" },
  ],
  category: { name: "Rudraksha", slug: "rudrakshas" },
  subcategory: { name: "5 Mukhi", slug: "5-mukhi" },
  reviewSummary: { averageRating: 4.6, totalReviews: 9 },
};

describe("absoluteUrl", () => {
  it("leaves absolute URLs untouched and resolves stored paths", () => {
    expect(absoluteUrl("https://x.test/a.jpg", ORIGIN)).toBe("https://x.test/a.jpg");
    expect(absoluteUrl("/uploads/a.jpg", ORIGIN)).toBe(`${ORIGIN}/uploads/a.jpg`);
    expect(absoluteUrl("uploads/a.jpg", ORIGIN)).toBe(`${ORIGIN}/uploads/a.jpg`);
  });

  it("returns null for empty or non-string input", () => {
    expect(absoluteUrl("", ORIGIN)).toBeNull();
    expect(absoluteUrl(null, ORIGIN)).toBeNull();
    expect(absoluteUrl(undefined, ORIGIN)).toBeNull();
  });
});

describe("availabilityOf", () => {
  it("reports InStock only when the product is active and has stock", () => {
    expect(availabilityOf({ status: "active", stockQuantity: 3 })).toBe("https://schema.org/InStock");
  });

  it("reports OutOfStock for zero or missing stock", () => {
    expect(availabilityOf({ status: "active", stockQuantity: 0 })).toBe("https://schema.org/OutOfStock");
    expect(availabilityOf({ status: "active" })).toBe("https://schema.org/OutOfStock");
  });

  it("never advertises a draft or hidden product", () => {
    expect(availabilityOf({ status: "draft", stockQuantity: 99 })).toBe("https://schema.org/OutOfStock");
  });
});

describe("buildProductJsonLd — complete product", () => {
  const data = buildProductJsonLd(fullProduct, { origin: ORIGIN });

  it("emits the fields Google needs for a product snippet", () => {
    expect(data["@context"]).toBe("https://schema.org");
    expect(data["@type"]).toBe("Product");
    expect(data.name).toBe("5 Mukhi Rudraksha");
    expect(data.image).toHaveLength(2);
    expect(data.image[0]).toBe(`${ORIGIN}/uploads/products/p-1/front.webp`);
    expect(data.offers["@type"]).toBe("Offer");
    expect(data.offers.price).toBe(1200);
    expect(data.offers.priceCurrency).toBe("INR");
    expect(data.offers.availability).toBe("https://schema.org/InStock");
    expect(data.offers.url).toBe(`${ORIGIN}/product/5-mukhi-rudraksha`);
  });

  it("uses the real product id as sku and strips HTML from the description", () => {
    expect(data.sku).toBe("p-1");
    expect(data.description).toBe("Natural Nepali bead, energised before dispatch.");
  });

  it("includes aggregateRating only from real review data", () => {
    expect(data.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.6,
      reviewCount: 9,
    });
  });

  it("carries material and country of origin when the row has them", () => {
    expect(data.material).toBe("Rudraksha, red thread");
    expect(data.countryOfOrigin).toBe("Nepal");
  });

  it("never invents identifiers, brand or certification", () => {
    expect(data).not.toHaveProperty("gtin");
    expect(data).not.toHaveProperty("gtin13");
    expect(data).not.toHaveProperty("mpn");
    expect(data).not.toHaveProperty("brand");
    expect(JSON.stringify(data)).not.toMatch(/certif/i);
  });
});

describe("buildProductJsonLd — missing optional fields", () => {
  const minimal = {
    id: "p-2",
    name: "Bracelet",
    slug: "bracelet",
    price: 499,
    stockQuantity: 1,
    status: "active",
    images: [{ url: "/uploads/b.webp" }],
  };

  it("still produces a valid entry without description, rating, material or category", () => {
    const data = buildProductJsonLd(minimal, { origin: ORIGIN });

    expect(data["@type"]).toBe("Product");
    expect(data).not.toHaveProperty("description");
    expect(data).not.toHaveProperty("aggregateRating");
    expect(data).not.toHaveProperty("material");
    expect(data).not.toHaveProperty("countryOfOrigin");
  });

  it("omits aggregateRating when the review count is zero", () => {
    const data = buildProductJsonLd(
      { ...minimal, reviewSummary: { averageRating: 0, totalReviews: 0 } },
      { origin: ORIGIN }
    );
    expect(data).not.toHaveProperty("aggregateRating");
  });
});

describe("buildProductJsonLd — out of stock", () => {
  it("marks the offer OutOfStock but keeps it a valid product", () => {
    const data = buildProductJsonLd(
      { ...fullProduct, stockQuantity: 0 },
      { origin: ORIGIN }
    );
    expect(data.offers.availability).toBe("https://schema.org/OutOfStock");
    expect(data.offers.price).toBe(1200);
  });
});

describe("buildProductJsonLd — invalid or missing data", () => {
  it("returns null rather than emitting invalid markup", () => {
    expect(buildProductJsonLd(null, { origin: ORIGIN })).toBeNull();
    expect(buildProductJsonLd(undefined, { origin: ORIGIN })).toBeNull();
    expect(buildProductJsonLd({}, { origin: ORIGIN })).toBeNull();
  });

  it("requires a name", () => {
    expect(buildProductJsonLd({ ...fullProduct, name: "   " }, { origin: ORIGIN })).toBeNull();
  });

  it("requires a usable price", () => {
    expect(buildProductJsonLd({ ...fullProduct, price: null }, { origin: ORIGIN })).toBeNull();
    expect(buildProductJsonLd({ ...fullProduct, price: "abc" }, { origin: ORIGIN })).toBeNull();
    expect(buildProductJsonLd({ ...fullProduct, price: -5 }, { origin: ORIGIN })).toBeNull();
  });

  it("requires at least one image", () => {
    expect(buildProductJsonLd({ ...fullProduct, images: [] }, { origin: ORIGIN })).toBeNull();
    expect(buildProductJsonLd({ ...fullProduct, images: [{ url: "" }] }, { origin: ORIGIN })).toBeNull();
  });
});

describe("breadcrumbs", () => {
  it("builds Home → category → subcategory → product from the product row", () => {
    const trail = productBreadcrumbs(fullProduct);

    expect(trail.map((item) => item.name)).toEqual([
      "Home",
      "Rudraksha",
      "5 Mukhi",
      "5 Mukhi Rudraksha",
    ]);
    expect(trail[1].path).toBe("/shop/rudrakshas");
    expect(trail[3].path).toBe("/product/5-mukhi-rudraksha");
  });

  it("drops the subcategory when the product has none", () => {
    const trail = productBreadcrumbs({ ...fullProduct, subcategory: null });
    expect(trail.map((item) => item.name)).toEqual(["Home", "Rudraksha", "5 Mukhi Rudraksha"]);
  });

  it("numbers positions contiguously and absolutises every URL", () => {
    const data = buildBreadcrumbJsonLd(productBreadcrumbs(fullProduct), { origin: ORIGIN });

    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement).toHaveLength(4);
    data.itemListElement.forEach((entry, index) => {
      expect(entry.position).toBe(index + 1);
      expect(entry["@type"]).toBe("ListItem");
      expect(entry.item).toMatch(/^https:\/\//);
    });
  });

  it("returns null for a trail that carries no hierarchy", () => {
    expect(buildBreadcrumbJsonLd([], { origin: ORIGIN })).toBeNull();
    expect(buildBreadcrumbJsonLd(null, { origin: ORIGIN })).toBeNull();
    expect(buildBreadcrumbJsonLd([{ name: "Home", path: "/" }], { origin: ORIGIN })).toBeNull();
  });

  it("drops entries without a name or a resolvable URL and renumbers", () => {
    const data = buildBreadcrumbJsonLd(
      [
        { name: "Home", path: "/" },
        { name: "", path: "/shop/x" },
        { name: "Shop", path: "/shop/x" },
        { name: "Product", path: "" },
      ],
      { origin: ORIGIN }
    );

    expect(data.itemListElement.map((e) => e.name)).toEqual(["Home", "Shop"]);
    expect(data.itemListElement[1].position).toBe(2);
  });
});

describe("buildGraph", () => {
  it("keeps only real nodes and returns null when nothing survives", () => {
    const product = buildProductJsonLd(fullProduct, { origin: ORIGIN });
    const graph = buildGraph([product, null, undefined]);
    expect(graph["@graph"]).toHaveLength(1);

    expect(buildGraph([null, undefined])).toBeNull();
    expect(buildGraph([])).toBeNull();
  });
});
