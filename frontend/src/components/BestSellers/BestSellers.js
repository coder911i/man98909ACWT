import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./BestSellers.css";
import PlaceholderImg from "../ProductImage/PlaceholderImg";
import BASE_URL from "../../config";

/**
 * Best Sellers (PRD H1.4).
 *
 * The ranking is decided on the server: admin-pinned products first, then units
 * actually sold. This component only renders what it is given, so there is one
 * definition of "best seller" rather than one per surface.
 */
const BestSellers = ({ limit = 8 }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    fetch(`${BASE_URL}/products/best-sellers?limit=${limit}`)
      .then((response) => response.json().catch(() => ({})))
      .then((data) => {
        if (cancelled) return;
        const items = data?.data?.products;
        if (Array.isArray(items)) setProducts(items);
      })
      .catch(() => {
        // A failed fetch simply hides the row; it must not break the page.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [limit]);

  if (loading || products.length === 0) return null;

  return (
    <section className="best-sellers" aria-labelledby="best-sellers-heading">
      <h2 className="best-sellers-heading" id="best-sellers-heading">
        Best sellers
      </h2>

      <div className="best-sellers-grid">
        {products.map((product) => {
          const image = product.images?.find((i) => i.isPrimary) || product.images?.[0];
          const imageUrl = image?.imageUrl
            ? /^https?:\/\//i.test(image.imageUrl)
              ? image.imageUrl
              : `${BASE_URL}${image.imageUrl}`
            : "";

          return (
            <Link
              key={product.id}
              to={`/product/${product.slug || product.id}`}
              className="best-seller-card"
            >
              <PlaceholderImg
                slot="best-seller"
                src={imageUrl}
                alt={product.name}
                className="best-seller-media"
              />
              <span className="best-seller-name">{product.name}</span>
              <span className="best-seller-price">
                ₹{Number(product.price || 0).toLocaleString("en-IN")}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default BestSellers;
