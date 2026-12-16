import React from "react";
import "./ProductImage.css";

/**
 * Every product and service image on the site is a placeholder until the real
 * artwork arrives.
 *
 * The images were removed on request. Rather than an empty box, each slot shows a
 * labelled glass frame naming the slot it occupies — so when the images come back
 * with cloud ids, each one can be pointed at a named position instead of guessed.
 *
 * `slot` is that name. It is shown on the placeholder and is the handle to quote
 * when assigning an image.
 */
const ProductImage = ({ slot = "product", label, className = "", aspect }) => (
  <div
    className={`product-image product-image--empty ${className}`.trim()}
    style={aspect ? { aspectRatio: aspect } : undefined}
    data-image-slot={slot}
    role="img"
    aria-label={label ? `${label} — image pending` : "Image pending"}
  >
    <span className="product-image-mark" aria-hidden="true">✦</span>
    <span className="product-image-slot">{label || slot}</span>
    <span className="product-image-note">image pending</span>
  </div>
);

export default ProductImage;
