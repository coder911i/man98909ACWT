import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./FeaturedGroups.css";
import PlaceholderImg from "../ProductImage/PlaceholderImg";
import BASE_URL from "../../config";

/**
 * The four featured groups on the homepage (PRD H1.6).
 *
 * The PRD names them exactly, including the trademark on the fourth:
 *   Premium Rudraksh · Special Gemstone Bracelets · Exclusive Pooja Products ·
 *   AMMOGH Premium Collection™
 *
 * Each group is a row over one category. A group whose category has no products
 * is not rendered at all — an empty titled row is worse than no row, and the PRD
 * does not ask for a placeholder.
 *
 * The names are constants here rather than admin-editable because the PRD fixes
 * them; B5 moves the editable content (Why Choose Us, WhatsApp settings) and
 * leaves this alone.
 */

const GROUPS = [
  { key: "premium-rudraksh", title: "Premium Rudraksh", slug: "rudraksha", limit: 4 },
  { key: "gemstone-bracelets", title: "Special Gemstone Bracelets", slug: "bracelets", limit: 4 },
  { key: "pooja", title: "Exclusive Pooja Products", slug: "pooja", limit: 4 },
  { key: "ammogh", title: "AMMOGH Premium Collection™", slug: "gemstones", limit: 4 }
];

const toImageUrl = (image) => {
  if (!image) return "";
  if (/^https?:\/\//i.test(image)) return image;
  return `${BASE_URL}${image.startsWith("/") ? "" : "/"}${image}`;
};

const GroupRow = ({ group }) => {
  const [products, setProducts] = useState([]);

  useEffect(() => {
    let cancelled = false;

    fetch(`${BASE_URL}/products?categorySlug=${encodeURIComponent(group.slug)}&limit=${group.limit}`)
      .then((response) => response.json().catch(() => ({})))
      .then((data) => {
        if (cancelled) return;
        const items = data?.data?.products || data?.data || [];
        if (Array.isArray(items)) setProducts(items.slice(0, group.limit));
      })
      .catch(() => {
        // A failed row simply does not render.
      });

    return () => {
      cancelled = true;
    };
  }, [group.slug, group.limit]);

  if (products.length === 0) return null;

  return (
    <div className="featured-group">
      <h3 className="featured-group-title">{group.title}</h3>

      <div className="featured-group-grid">
        {products.map((product) => {
          const primary = product.images?.find((i) => i.isPrimary) || product.images?.[0];
          return (
            <Link
              key={product.id}
              to={`/product/${product.slug || product.id}`}
              className="featured-group-card"
            >
              <PlaceholderImg
                slot={`featured-${group.key}`}
                src={toImageUrl(primary?.imageUrl)}
                alt={product.name}
                className="featured-group-media"
              />
              <span className="featured-group-name">{product.name}</span>
              <span className="featured-group-price">
                ₹{Number(product.price || 0).toLocaleString("en-IN")}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

const FeaturedGroups = () => (
  <section className="featured-groups" aria-labelledby="featured-groups-heading">
    <h2 className="featured-groups-heading" id="featured-groups-heading">
      Featured collections
    </h2>
    {GROUPS.map((group) => (
      <GroupRow key={group.key} group={group} />
    ))}
  </section>
);

export default FeaturedGroups;
