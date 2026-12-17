import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./CategoryTiles.css";
import PlaceholderImg from "../ProductImage/PlaceholderImg";
import { getCategories } from "../../api/getCategories";
import { useHiddenCategories } from "../../api/hiddenCategories";

/**
 * The six category tiles on the homepage (PRD H1.3).
 *
 * The PRD names the set: Rudraksh, Gemstones, Crystals, Bracelets, Pooja
 * Essentials, Sacred Devotional Mist. This renders those six in that order.
 *
 * A category with no products is still shown, marked "Coming soon" rather than
 * hidden — the PRD allows either, and an empty tile that says why is more honest
 * than a tile that silently disappears.
 */

const PRD_TILES = [
  { slug: "rudraksha", label: "Rudraksh" },
  { slug: "gemstones", label: "Gemstones" },
  { slug: "crystals", label: "Crystals" },
  { slug: "bracelets", label: "Bracelets" },
  { slug: "pooja", label: "Pooja Essentials" },
  { slug: "sacred-devotional-mist", label: "Sacred Devotional Mist" }
];

const CategoryTiles = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const { isCategoryHidden } = useHiddenCategories();

  useEffect(() => {
    let cancelled = false;

    getCategories()
      .then((result) => {
        if (cancelled) return;
        if (result?.success && Array.isArray(result.data)) {
          setCategories(result.data);
        }
      })
      .catch(() => {
        // A failed fetch leaves the tiles out; it must not take the page down.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Match each PRD tile to a live category by slug. A tile with no matching
  // category is dropped rather than rendered as a dead link.
  const bySlug = new Map(categories.map((c) => [String(c.slug || "").toLowerCase(), c]));

  const tiles = PRD_TILES.map((tile) => {
    const match = bySlug.get(tile.slug);
    if (!match) return null;
    // isCategoryHidden takes keys (slug, title), not the category object.
    if (isCategoryHidden && isCategoryHidden(match.slug, match.name)) return null;
    return { ...tile, category: match };
  }).filter(Boolean);

  if (loading || tiles.length === 0) return null;

  return (
    <section className="category-tiles" aria-labelledby="category-tiles-heading">
      <h2 className="category-tiles-heading" id="category-tiles-heading">
        Shop by category
      </h2>

      <div className="category-tiles-grid">
        {tiles.map((tile) => {
          const productCount = Number(tile.category.productCount || 0);
          const comingSoon = tile.category.comingSoon === true;

          return (
            <Link
              key={tile.slug}
              to={`/category/${tile.category.slug}`}
              className="category-tile"
            >
              <div className="category-tile-media">
                <PlaceholderImg
                  slot={`category-tile-${tile.slug}`}
                  src={tile.category.image || ""}
                  alt={tile.label}
                />
              </div>

              <span className="category-tile-label">{tile.label}</span>

              {comingSoon && (
                <span className="category-tile-note">Coming soon</span>
              )}
              {!comingSoon && productCount === 0 && (
                <span className="category-tile-note">Coming soon</span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default CategoryTiles;
