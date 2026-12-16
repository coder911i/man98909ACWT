import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BASE_URL from "../../config";
import { getImageSrc } from "../../utils/image";
import ProductImage from "../../components/ProductImage/ProductImage";
import "./NewArrivals.css";

/**
 * New arrivals (PRD R05).
 *
 * The product API already sorts newest-first by default, so this asks for the
 * first page and renders it — no new endpoint, no invented ordering.
 */
/**
 * PRD H1.5: the "New Arrival" badge, with an optional auto-expiry.
 *
 * A product is new for a window measured from its own createdAt, so the badge
 * ages out on its own and nobody has to remember to remove it. When createdAt is
 * missing the badge is not shown: guessing "new" is worse than staying quiet.
 */
const NEW_WINDOW_DAYS = 30;

const isNewArrival = (item) => {
  if (!item?.createdAt) return false;
  const created = new Date(item.createdAt);
  if (Number.isNaN(created.getTime())) return false;
  const ageDays = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24);
  return ageDays >= 0 && ageDays <= NEW_WINDOW_DAYS;
};

const NewArrivals = ({ limit = 8 }) => {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch(`${BASE_URL}/products?limit=${limit}`);
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;

        if (response.ok) {
          const items = (data.data && (data.data.products || data.data.items)) || [];
          setProducts(Array.isArray(items) ? items : []);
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

  // Nothing to say and nothing to show: stay out of the way rather than
  // rendering an empty band on the homepage.
  if (!loading && (failed || products.length === 0)) return null;

  return (
    <section className="new-arrivals" aria-labelledby="new-arrivals-title">
      <div className="new-arrivals-head">
        <h2 id="new-arrivals-title">New Arrivals</h2>
      </div>

      {loading ? (
        <p className="new-arrivals-muted">Loading new arrivals...</p>
      ) : (
        <div className="new-arrivals-grid">
          {products.map((item) => {
            const image =
              item.images?.find((img) => img?.isPrimary)?.imageUrl || item.images?.[0]?.imageUrl;

            return (
              <button
                type="button"
                className="productCard new-arrival-card"
                key={item.id}
                onClick={() => navigate(`/product/${item.slug || item.id}`)}
              >
                <ProductImage slot="new-arrival" />
                {isNewArrival(item) && (
                  <span className="new-arrival-badge">New Arrival</span>
                )}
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

export default NewArrivals;
