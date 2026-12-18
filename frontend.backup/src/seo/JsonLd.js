import React from "react";
import { Helmet } from "react-helmet-async";
import { buildGraph, buildProductJsonLd, buildBreadcrumbJsonLd, productBreadcrumbs } from "./structuredData";

/**
 * Emits one JSON-LD script tag into <head>.
 *
 * The page renders a single instance of this component with a `@graph`, so two
 * components can never produce duplicate Product markup. `data-seo-jsonld`
 * marks the tag so tests (and the duplicate check) can find it without relying
 * on tag order.
 */
export const JsonLd = ({ data, id = "page" }) => {
  if (!data) return null;

  return (
    <Helmet>
      <script type="application/ld+json" data-seo-jsonld={id}>
        {JSON.stringify(data)}
      </script>
    </Helmet>
  );
};

/**
 * Product page structured data: Product + BreadcrumbList in one graph.
 *
 * Both nodes are built from data the page already renders. If the product row
 * cannot support a valid Product entry (no name, price or image) the Product
 * node is dropped and only the breadcrumb survives — never invalid markup.
 */
export const ProductStructuredData = ({ product, origin = "", path = "", breadcrumbs = null }) => {
  if (!product) return null;

  const productNode = buildProductJsonLd(product, { origin, path });
  // Prefer the trail the page actually renders; fall back to deriving it from
  // the product row when the caller does not pass one.
  const trail = Array.isArray(breadcrumbs) && breadcrumbs.length > 0 ? breadcrumbs : productBreadcrumbs(product);
  const breadcrumbNode = buildBreadcrumbJsonLd(trail, { origin });
  const graph = buildGraph([productNode, breadcrumbNode]);

  return <JsonLd data={graph} id="product" />;
};

export default JsonLd;
