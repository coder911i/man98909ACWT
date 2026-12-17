import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import BASE_URL from "../../config";
import ProductImage from "../../components/ProductImage/ProductImage";
import "./ConsultationSection.css";
import Loader from "../../components/Loader/Loader";

const money = (value) =>
  value === null || value === undefined
    ? null
    : `from ₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

/**
 * Consultation services on the homepage (PRD R07).
 *
 * Everything comes from /consultations/services — title, description, image and
 * the real starting fee. No invented prices and no "expert astrologers" claims.
 */
// PRD H1.7 names four services: Astrology, Numerology, Mobile Numerology and
// Vastu. Three was showing an incomplete set.
const ConsultationSection = ({ limit = 4 }) => {
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch(`${BASE_URL}/consultations/services`);
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;

        if (response.ok) {
          const items = Array.isArray(data.data) ? data.data : [];
          setServices(items.slice(0, limit));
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

  if (!loading && (failed || services.length === 0)) return null;

  return (
    <section className="consultation-section" aria-labelledby="consultation-title">
      <div className="consultation-head">
        <h2 id="consultation-title">Book a Consultation</h2>
        <p className="consultation-lede">
          Talk to an astrologer about your chart, your gemstones or a specific concern.
        </p>
      </div>

      {loading ? (
        <Loader label="Loading consultations..." />
      ) : (
        <div className="consultation-grid">
          {services.map((service) => (
            <article className="consultation-card" key={service.id}>
              <ProductImage slot="consultation" />
              <div className="consultation-card-body">
                <h3>{service.title}</h3>
                {service.shortDescription && (
                  <p className="consultation-desc">{service.shortDescription}</p>
                )}
                <div className="consultation-meta">
                  {service.startingFee !== null && service.startingFee !== undefined && (
                    <span className="consultation-fee">{money(service.startingFee)}</span>
                  )}
                  {service.consultantCount > 0 && (
                    <span className="consultation-count">
                      {service.consultantCount} astrologer{service.consultantCount === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="consultation-cta"
                  onClick={() => navigate(`/consultation/book/${service.slug}`)}
                >
                  View details
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

export default ConsultationSection;
