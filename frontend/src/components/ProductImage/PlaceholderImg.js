import React from "react";
import "./ProductImage.css";

/**
 * A drop-in replacement for <img> while the real artwork is pending.
 *
 * It accepts the same props the call sites already pass (src, alt, className) and
 * ignores `src`, so a file only needs its tag name changed and one import added.
 *
 * The visible label is the slot name when one is given. Without it the frame shows
 * only a mark, so the placeholder never repeats text that is already on the page.
 */
const PlaceholderImg = ({ slot, alt, className = "", style, aspect, ...rest }) => (
  <div
    className={`product-image product-image--empty ${className}`.trim()}
    style={aspect ? { aspectRatio: aspect, ...style } : style}
    data-image-slot={slot || "image"}
    role="img"
    aria-label={alt || (slot ? `${slot} — image pending` : "Image pending")}
    {...rest}
  >
    <span className="product-image-mark" aria-hidden="true">✦</span>
    {slot && <span className="product-image-slot">{slot}</span>}
    {!slot && <span className="product-image-note">image pending</span>}
  </div>
);

export default PlaceholderImg;
