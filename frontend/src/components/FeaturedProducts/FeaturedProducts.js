import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BASE_URL from "../../config";
import { getImageSrc } from "../../utils/image";
import ProductImage from "../../components/ProductImage/ProductImage";
import "./FeaturedProducts.css";
import Loader from "../../components/Loader/Loader";

/**
 * Curated homepage row (PRD R06).
 *
 * Only products an admin marked featured appear here — the server filters on
 * isFeatured AND isActive, so this cannot quietly promote anything else.
 */
const FeaturedProducts = ({ limit = 4 }) => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch(`${BASE_URL}/products/featured?limit=${limit}`);
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;

        if (response.ok) {
          setProducts((data.data && data.data.products) || []);
        } else {
          setFailed(true);
        }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [limit]);

  // Nothing curated yet: stay out of the way rather than show an empty band.
  if (!loading && (failed || products.length === 0)) return null;

  return (
    <section className="featured-products" aria-labelledby="featured-title">
      <div className="featured-head">
        <h2 id="featured-title">Featured</h2>
      </div>

      {loading ? (
        <Loader label="Loading featured products..." />
      ) : (
        <div className="featured-grid">
          {products.map((item) => {
            const image =
              item.images?.find((img) => img?.isPrimary)?.imageUrl || item.images?.[0]?.imageUrl;

            return (
              <button
                type="button"
                className="productCard featured-card"
                key={item.id}
                onClick={() => navigate(`/product/${item.slug || item.id}`)}
              >
                <ProductImage slot="featured" />
                <div className="cardBody">
                  <h4>{item.name || item.title}</h4>
                  <h5>₹{Number(item.price || 0).toLocaleString("en-IN")}</h5>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default FeaturedProducts;
