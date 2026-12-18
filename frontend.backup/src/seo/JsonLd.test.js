import React from "react";
import { render } from "@testing-library/react";
import { JsonLd, ProductStructuredData } from "./JsonLd";

// Same convention as the existing ProductFaq test: Helmet's children are
// rendered in place so the script tag can be inspected without depending on
// how react-helmet-async flushes to document.head in jsdom.
jest.mock("react-helmet-async", () => ({
  Helmet: ({ children }) => <div data-testid="helmet">{children}</div>,
}));

const ORIGIN = "https://astrologicalsolutions.in";

const product = {
  id: "p-1",
  name: "5 Mukhi Rudraksha",
  slug: "5-mukhi-rudraksha",
  price: 1200,
  stockQuantity: 4,
  status: "active",
  images: [{ url: "/uploads/p-1.webp", isPrimary: true }],
  category: { name: "Rudraksha", slug: "rudrakshas" },
  subcategory: { name: "5 Mukhi", slug: "5-mukhi" },
  reviewSummary: { averageRating: 4.5, totalReviews: 2 },
};

const scriptsIn = (container) =>
  Array.from(container.querySelectorAll('script[type="application/ld+json"]'));

describe("JsonLd", () => {
  it("writes nothing when there is no data", () => {
    const { container } = render(<JsonLd data={null} />);
    expect(scriptsIn(container)).toHaveLength(0);
  });

  it("emits exactly one script tag containing parseable JSON", () => {
    const { container } = render(
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Thing", name: "x" }} />
    );

    const scripts = scriptsIn(container);
    expect(scripts).toHaveLength(1);
    expect(JSON.parse(scripts[0].textContent)).toMatchObject({ "@type": "Thing", name: "x" });
  });
});

describe("ProductStructuredData", () => {
  it("emits Product and BreadcrumbList together in a single @graph", () => {
    const { container } = render(
      <ProductStructuredData
        product={product}
        origin={ORIGIN}
        path="/product/5-mukhi-rudraksha"
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "Rudraksha", path: "/shop/rudrakshas" },
          { name: "5 Mukhi", path: "/shop/rudrakshas/5-mukhi" },
          { name: "5 Mukhi Rudraksha", path: "/product/5-mukhi-rudraksha" },
        ]}
      />
    );

    // One script for the page — two components cannot produce duplicate markup.
    const scripts = scriptsIn(container);
    expect(scripts).toHaveLength(1);

    const doc = JSON.parse(scripts[0].textContent);
    expect(doc["@context"]).toBe("https://schema.org");
    expect(doc["@graph"].map((node) => node["@type"])).toEqual(["Product", "BreadcrumbList"]);

    const productNode = doc["@graph"][0];
    expect(productNode.name).toBe("5 Mukhi Rudraksha");
    expect(productNode.image[0]).toBe(`${ORIGIN}/uploads/p-1.webp`);
    expect(productNode.offers.price).toBe(1200);
    expect(productNode.offers.availability).toBe("https://schema.org/InStock");

    const crumb = doc["@graph"][1];
    expect(crumb.itemListElement.map((entry) => entry.name)).toEqual([
      "Home",
      "Rudraksha",
      "5 Mukhi",
      "5 Mukhi Rudraksha",
    ]);
  });

  it("keeps the offer URL equal to the canonical path it was given", () => {
    const { container } = render(
      <ProductStructuredData
        product={product}
        origin={ORIGIN}
        path="/product/5-mukhi-rudraksha"
        breadcrumbs={[
          { name: "Home", path: "/" },
          { name: "5 Mukhi Rudraksha", path: "/product/5-mukhi-rudraksha" },
        ]}
      />
    );

    const doc = JSON.parse(scriptsIn(container)[0].textContent);
    expect(doc["@graph"][0].offers.url).toBe(`${ORIGIN}/product/5-mukhi-rudraksha`);
    expect(doc["@graph"][1].itemListElement[1].item).toBe(
      `${ORIGIN}/product/5-mukhi-rudraksha`
    );
  });

  it("falls back to deriving the trail when no breadcrumbs are passed", () => {
    const { container } = render(
      <ProductStructuredData product={product} origin={ORIGIN} path="/product/5-mukhi-rudraksha" />
    );

    const doc = JSON.parse(scriptsIn(container)[0].textContent);
    expect(doc["@graph"][1].itemListElement.map((entry) => entry.name)).toEqual([
      "Home",
      "Rudraksha",
      "5 Mukhi",
      "5 Mukhi Rudraksha",
    ]);
  });

  it("keeps only the breadcrumb when the product cannot support a valid entry", () => {
    const { container } = render(
      <ProductStructuredData
        product={{ ...product, price: null }}
        origin={ORIGIN}
        path="/product/5-mukhi-rudraksha"
      />
    );

    const doc = JSON.parse(scriptsIn(container)[0].textContent);
    expect(doc["@graph"]).toHaveLength(1);
    expect(doc["@graph"][0]["@type"]).toBe("BreadcrumbList");
  });

  it("renders nothing at all without a product", () => {
    const { container } = render(<ProductStructuredData product={null} origin={ORIGIN} />);
    expect(scriptsIn(container)).toHaveLength(0);
  });

  it("re-rendering does not leave duplicate script tags behind", () => {
    const { container, rerender } = render(
      <ProductStructuredData product={product} origin={ORIGIN} path="/product/5-mukhi-rudraksha" />
    );
    expect(scriptsIn(container)).toHaveLength(1);

    rerender(
      <ProductStructuredData product={product} origin={ORIGIN} path="/product/5-mukhi-rudraksha" />
    );
    expect(scriptsIn(container)).toHaveLength(1);
  });

  it("round-trips through JSON without loss", () => {
    const { container } = render(
      <ProductStructuredData product={product} origin={ORIGIN} path="/product/5-mukhi-rudraksha" />
    );

    const raw = scriptsIn(container)[0].textContent;
    const once = JSON.parse(raw);
    expect(JSON.parse(JSON.stringify(once))).toEqual(once);
  });
});
