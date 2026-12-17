// JSON-LD builders for the storefront.
//
// Every function here is pure: it takes the data the page already renders and
// returns a plain object, or `null` when the data cannot support a valid
// schema.org entry. Nothing is invented — no ratings without reviews, no brand
// without a brand field, no GTIN/MPN, no certification claims.
//
// Google's product snippet needs name, image and offers. When any of those is
// missing the builder returns null rather than emitting invalid markup, because
// invalid structured data is worse than none.

export const SCHEMA_CONTEXT = "https://schema.org";

/** Turns a stored image path into an absolute URL. Leaves absolute URLs alone. */
export const absoluteUrl = (value, origin = "") => {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  const base = String(origin || "").replace(/\/+$/, "");
  return `${base}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
};

// The API has returned image URLs under three different keys over time; the
// product page reads them in the same order.
const imageUrlOf = (image) => {
  if (!image) return null;
  if (typeof image === "string") return image;
  return image.imageUrl || image.url || image.path || null;
};

const collectImages = (product, origin) => {
  const list = Array.isArray(product && product.images) ? product.images : [];
  const urls = list.map((image) => absoluteUrl(imageUrlOf(image), origin)).filter(Boolean);

  // The API orders isPrimary first, so a single primary image is already first.
  return Array.from(new Set(urls));
};

const priceOf = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

/**
 * Availability is derived from real inventory only.
 *
 * A draft/hidden product is never advertised as purchasable, and zero stock is
 * OutOfStock — both come from the same rule the storefront badge uses.
 */
export const availabilityOf = (product) => {
  if (!product) return null;
  const status = String(product.status || "").toLowerCase();
  const hidden = status && status !== "active" && status !== "published";
  const stock = Number(product.stockQuantity);

  if (hidden) return `${SCHEMA_CONTEXT}/OutOfStock`;
  if (!Number.isFinite(stock) || stock <= 0) return `${SCHEMA_CONTEXT}/OutOfStock`;
  return `${SCHEMA_CONTEXT}/InStock`;
};

/**
 * Product JSON-LD for a detail page.
 *
 * Returns null when the page cannot support a valid product entry.
 */
export const buildProductJsonLd = (product, { origin = "", path = "" } = {}) => {
  if (!product || typeof product !== "object") return null;

  const name = String(product.name || "").trim();
  const price = priceOf(product.price);
  const images = collectImages(product, origin);

  if (!name || price === null || images.length === 0) return null;

  const url = absoluteUrl(path || `/product/${product.slug || product.id}`, origin);

  const data = {
    "@context": SCHEMA_CONTEXT,
    "@type": "Product",
    name,
    image: images,
    offers: {
      "@type": "Offer",
      price,
      priceCurrency: "INR",
      availability: availabilityOf(product),
      url,
      // Prices are per unit in this store; stating it prevents a mismatch with
      // multi-quantity orders.
      eligibleQuantity: { "@type": "QuantitativeValue", value: 1 },
    },
  };

  if (url) data.offers.url = url;
  else delete data.offers.url;

  // The product id is a real, stable identifier the store already uses.
  if (product.id) data.sku = String(product.id);

  const description = String(product.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (description) data.description = description.slice(0, 5000);

  // Only real, aggregated review data — never a placeholder or a rounded guess.
  const summary = product.reviewSummary || {};
  const totalReviews = Number(summary.totalReviews);
  const averageRating = Number(summary.averageRating);
  if (Number.isFinite(totalReviews) && totalReviews > 0 && Number.isFinite(averageRating) && averageRating > 0) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(averageRating.toFixed(2)),
      reviewCount: totalReviews,
    };
  }

  // PRD Phase E: Review schema, from real reviews only.
  //
  // Google requires a review body and an author for a Review to be valid, so a
  // review without either is skipped rather than padded with placeholder text. An
  // invented review in structured data is a manual-action risk, not a shortcut.
  const reviews = Array.isArray(product.reviews) ? product.reviews : [];
  const usableReviews = reviews
    .filter((review) => {
      const body = String(review?.comment || "").trim();
      const author = String(review?.authorName || review?.user?.name || "").trim();
      const rating = Number(review?.rating);
      return body && author && Number.isFinite(rating) && rating >= 1 && rating <= 5;
    })
    .slice(0, 10) // Google ignores more than this, and a huge block bloats the page
    .map((review) => ({
      "@type": "Review",
      reviewRating: {
        "@type": "Rating",
        ratingValue: Number(review.rating),
        bestRating: 5,
        worstRating: 1
      },
      author: {
        "@type": "Person",
        name: String(review.authorName || review.user.name).trim()
      },
      reviewBody: String(review.comment).trim().slice(0, 2000),
      ...(review.createdAt ? { datePublished: new Date(review.createdAt).toISOString().slice(0, 10) } : {})
    }));

  if (usableReviews.length) data.review = usableReviews;

  // Material and origin are real fields on the product row.
  const material = String(product.material || "").trim();
  if (material) data.material = material;

  const origin_ = String(product.origin || "").trim();
  if (origin_) data.countryOfOrigin = origin_;

  return data;
};

/**
 * BreadcrumbList JSON-LD.
 *
 * `items` is an ordered list of { name, path }. Entries without a name or a
 * resolvable URL are dropped, and positions are renumbered so the list stays
 * contiguous — a gap makes the markup invalid.
 */
export const buildBreadcrumbJsonLd = (items, { origin = "" } = {}) => {
  if (!Array.isArray(items)) return null;

  const cleaned = items
    .map((item) => {
      const name = String((item && item.name) || "").trim();
      const url = absoluteUrl(item && item.path, origin);
      return name && url ? { name, url } : null;
    })
    .filter(Boolean);

  // A one-item breadcrumb carries no information and Google ignores it.
  if (cleaned.length < 2) return null;

  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: cleaned.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
};

/**
 * The breadcrumb trail for a product page, built from the category and
 * subcategory the API actually returned.
 */
export const productBreadcrumbs = (product) => {
  if (!product) return [];

  const trail = [{ name: "Home", path: "/" }];
  const category = product.category;
  const subcategory = product.subcategory;

  if (category && category.name) {
    trail.push({
      name: category.name,
      path: category.slug ? `/shop/${category.slug}` : "/",
    });
  }

  if (subcategory && subcategory.name && category && category.slug) {
    trail.push({
      name: subcategory.name,
      path: `/shop/${category.slug}/${subcategory.slug || ""}`.replace(/\/$/, ""),
    });
  }

  trail.push({
    name: String(product.name || "Product").trim(),
    path: `/product/${product.slug || product.id}`,
  });

  return trail;
};

/**
 * Collapses several schema objects into one `@graph` document.
 *
 * The page emits a single script tag, so two components can never produce
 * duplicate Product markup.
 */
/**
 * Article structured data for a blog post (Batch 24).
 *
 * The brief lists Article among the schemas to emit, and nothing produced it —
 * blog posts carried only a title and a canonical. Article markup is what lets a
 * post appear with an author and a date rather than as a bare link.
 *
 * Nothing is invented. Every field is emitted only when the post actually has it,
 * and the function returns null when there is no usable title, because an Article
 * with no headline is invalid rather than merely incomplete.
 */
export const buildArticleJsonLd = (post, { origin = "", path = "" } = {}) => {
  if (!post || typeof post !== "object") return null;

  const headline = String(post.title || post.heading || "").trim();
  if (!headline) return null;

  const url = absoluteUrl(path || `/blog/${post.slug || post.id || ""}`, origin);

  const data = {
    "@context": SCHEMA_CONTEXT,
    "@type": "Article",
    headline: headline.slice(0, 110), // Google truncates beyond this
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url
  };

  const description = String(post.metaDescription || post.excerpt || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (description) data.description = description.slice(0, 300);

  const image = post.imageUrl || post.image;
  if (image) {
    // Article.image must be an absolute URL. Without an explicit origin we fall
    // back to the canonical site, because a relative path here is invalid markup
    // that validators reject.
    const resolved = absoluteUrl(image, origin || "https://astrologicalsolutions.in");
    if (resolved) data.image = [resolved];
  }

  // A date is only emitted when the row has one. A guessed date is worse than none.
  const published = post.publishedAt || post.createdAt;
  if (published) {
    const d = new Date(published);
    if (!Number.isNaN(d.getTime())) data.datePublished = d.toISOString();
  }
  if (post.updatedAt) {
    const d = new Date(post.updatedAt);
    if (!Number.isNaN(d.getTime())) data.dateModified = d.toISOString();
  }

  const authorName = String(post.authorName || post.author?.name || "").trim();
  if (authorName) {
    data.author = { "@type": "Person", name: authorName };
  } else {
    // Fall back to the publisher rather than leaving the field out: an Article
    // without an author is flagged by validators.
    data.author = { "@type": "Organization", name: "Astro Logical Solutions" };
  }

  data.publisher = {
    "@type": "Organization",
    name: "Astro Logical Solutions",
    url: origin || undefined
  };

  return data;
};

export const buildGraph = (nodes) => {
  const clean = (Array.isArray(nodes) ? nodes : []).filter(Boolean);
  if (clean.length === 0) return null;

  // The graph declares @context once; repeating it inside every node is valid
  // but noisy, and some validators flag it.
  const graph = clean.map((node) => {
    const { "@context": _ignored, ...rest } = node;
    return rest;
  });

  return { "@context": SCHEMA_CONTEXT, "@graph": graph };
};
