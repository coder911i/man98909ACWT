import React from "react";
import { Helmet } from "react-helmet-async";

/**
 * One SEO head for every page (Batch 8).
 *
 * Before this, 20 of 86 pages rendered Helmet at all, and only three carried a
 * canonical link. That is the classic duplicate-content setup: the same product
 * reachable at /product/abc and /shop/rudraksha, with nothing telling a crawler
 * which one is the real page.
 *
 * This component does not invent metadata. Every field is optional and only
 * rendered when a real value is supplied — an empty <title> or a made-up
 * description is worse than none.
 *
 * Usage:
 *   <Seo title="5 Mukhi Rudraksha" description={product.metaDescription}
 *        path={`/product/${product.slug}`} image={primaryImage} type="product" />
 */

export const SITE_NAME = "Astro Logical Solutions";
export const SITE_URL = "https://astrologicalsolutions.in";

/** Builds an absolute URL without doubling or dropping the slash. */
export const absoluteUrl = (path = "/") => {
  const clean = String(path || "/").trim();
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${SITE_URL}${clean.startsWith("/") ? clean : `/${clean}`}`;
};

/** Trims to a length a search result will actually show, on a word boundary. */
export const truncate = (text, max = 158) => {
  const value = String(text || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > 60 ? cut.slice(0, space) : cut).trim()}…`;
};

const Seo = ({
  title,
  description,
  path,
  image,
  type = "website",
  noIndex = false,
  canonical,
  jsonLd
}) => {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — Rudraksha, Gemstones & Vedic Consultations`;
  const canonicalUrl = canonical || absoluteUrl(path || "/");
  const desc = description ? truncate(description) : null;
  const imageUrl = image ? absoluteUrl(image) : null;

  return (
    <Helmet>
      <title>{fullTitle}</title>
      {desc && <meta name="description" content={desc} />}

      {/* The canonical is always emitted: without it, a page reachable by two
          URLs competes with itself in search. */}
      <link rel="canonical" href={canonicalUrl} />

      {noIndex ? (
        <meta name="robots" content="noindex, nofollow" />
      ) : (
        <meta name="robots" content="index, follow" />
      )}

      {/* Open Graph — what a shared link looks like in WhatsApp, the main
          sharing channel for this audience. */}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      {desc && <meta property="og:description" content={desc} />}
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:type" content={type} />
      {imageUrl && <meta property="og:image" content={imageUrl} />}

      <meta name="twitter:card" content={imageUrl ? "summary_large_image" : "summary"} />
      <meta name="twitter:title" content={fullTitle} />
      {desc && <meta name="twitter:description" content={desc} />}
      {imageUrl && <meta name="twitter:image" content={imageUrl} />}

      {/* Structured data is passed in by the page, which is the only layer that
          knows whether the numbers behind it are real. */}
      {jsonLd ? <script type="application/ld+json">{JSON.stringify(jsonLd)}</script> : null}
    </Helmet>
  );
};

export default Seo;
