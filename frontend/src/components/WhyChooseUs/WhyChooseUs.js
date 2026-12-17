import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getContentPoints } from "../../api/contentApi";
import "./WhyChooseUs.css";

/**
 * Why choose us (PRD R09).
 *
 * Every line here is a claim the site already publishes elsewhere:
 * the four trust points are the ones shown on every product page, and the
 * shipping facts come from the published Shipping Policy. Nothing new is
 * asserted — a "Why choose us" section is exactly where invented claims creep in.
 */
const POINTS = [
  { id: "original", title: "100% Original", detail: "Natural Rudraksha and gemstones, as described." },
  { id: "certified", title: "Lab Certified", detail: "Certification details shown on the product page." },
  { id: "quality", title: "Premium Quality", detail: "Each piece is checked before it is packed." },
  { id: "packaging", title: "Secure Packaging", detail: "Packed to survive the journey to you." }
];

const SHIPPING = [
  { id: "free", label: "Free shipping across India" },
  { id: "dispatch", label: "Dispatched within 4 business days" }
];

const WhyChooseUs = () => {
  // Published copy wins; the constants stay as the fallback so an empty table or a
  // failed request never leaves the section blank.
  const [points, setPoints] = useState(null);
  const [shipping, setShipping] = useState(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getContentPoints("why-choose-us"), getContentPoints("shipping-promise")]).then(
      ([pointsResult, shippingResult]) => {
        if (cancelled) return;
        if (pointsResult.ok && pointsResult.data.length > 0) setPoints(pointsResult.data);
        if (shippingResult.ok && shippingResult.data.length > 0) setShipping(shippingResult.data);
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const shownPoints = points || POINTS;
  const shownShipping = shipping
    ? shipping.map((item) => ({ id: item.id, label: item.title }))
    : SHIPPING;

  return (
    <section className="why-choose-us" aria-labelledby="why-title">
      <div className="why-head">
        <h2 id="why-title">Why Choose Us</h2>
      </div>

      <ul className="why-grid">
        {shownPoints.map((point) => (
          <li className="why-card" key={point.id}>
            <span className="why-mark" aria-hidden="true">✦</span>
            <h3>{point.title}</h3>
            <p>{point.detail}</p>
          </li>
        ))}
      </ul>

      <ul className="why-strip">
        {shownShipping.map((item) => (
          <li key={item.id}>{item.label}</li>
        ))}
        <li>
          <Link to="/Shipping-Policy">Read the shipping policy</Link>
        </li>
      </ul>
    </section>
  );
};

export default WhyChooseUs;
