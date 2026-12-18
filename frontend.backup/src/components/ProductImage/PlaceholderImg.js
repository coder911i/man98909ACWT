import React from "react";

/**
 * A drop-in replacement for <img> while the real artwork is pending.
 *
 * It renders a real <img> — not a div — with an inline SVG as the source. That
 * matters more than it looks: an <img> has intrinsic sizing, so every rule the
 * app already writes for images (`.product-image img { height: 93% }`, a fixed
 * 170x140 logo box, a swiper slide's aspect ratio) keeps applying. An earlier
 * version rendered a div, and those rules silently stopped matching, which made
 * placeholders balloon into full-width blocks and cover the page.
 *
 * The slot name is baked into the SVG so whoever fills in the artwork can still
 * tell which image belongs where.
 */

const escapeXml = (value) =>
  String(value).replace(/[<>&"']/g, (ch) => {
    switch (ch) {
      case "<": return "&lt;";
      case ">": return "&gt;";
      case "&": return "&amp;";
      case '"': return "&quot;";
      default: return "&apos;";
    }
  });

const buildSvg = (label) => {
  const text = escapeXml((label || "image pending").toUpperCase());

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F0FBFE"/>
      <stop offset="55%" stop-color="#D6F4FB"/>
      <stop offset="100%" stop-color="#FFFFFF"/>
    </linearGradient>
  </defs>
  <rect width="400" height="400" fill="url(#g)"/>
  <rect x="12" y="12" width="376" height="376" rx="18"
        fill="none" stroke="#0891B2" stroke-opacity="0.30"
        stroke-width="2" stroke-dasharray="10 8"/>
  <g fill="none" stroke="#0891B2" stroke-opacity="0.45" stroke-width="2">
    <circle cx="200" cy="168" r="26"/>
    <path d="M200 142 L200 138 M200 194 L200 198 M174 168 L170 168 M226 168 L230 168"/>
  </g>
  <text x="200" y="232" text-anchor="middle"
        font-family="Inter, -apple-system, Segoe UI, Roboto, sans-serif"
        font-size="19" font-weight="700" letter-spacing="1.5"
        fill="#0787A0">${text}</text>
</svg>`;
};

/**
 * Renders either the pending-artwork placeholder, or the real image.
 *
 * By default this is a placeholder: product photography was removed pending cloud
 * image IDs, so 60-odd product slots deliberately show a stand-in while keeping the
 * intended source in `data-image-src`.
 *
 * `showImage` is the opt-in for assets that are NOT pending - a bundled brand logo,
 * an ISO badge, a consultant portrait. Those files ship with the bundle, so drawing
 * a dashed "LOGIN" box where the logo belongs is a defect, not a pending state.
 *
 * If the real image fails to load we fall back to the placeholder rather than leaving
 * a broken-image icon, so a missing file still degrades gracefully.
 */
const PlaceholderImg = ({
  slot,
  alt,
  className = "",
  style,
  aspect,
  src,
  showImage = false,
  ...rest
}) => {
  const label = slot || alt || "image pending";
  const [failed, setFailed] = React.useState(false);

  if (showImage && src && !failed) {
    return (
      <img
        className={className || undefined}
        style={aspect ? { aspectRatio: aspect, ...style } : style}
        data-image-slot={slot || "image"}
        data-image-src={src}
        src={src}
        alt={alt || ""}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        {...rest}
      />
    );
  }

  return (
    <img
      className={`product-image product-image--empty ${className}`.trim()}
      style={aspect ? { aspectRatio: aspect, ...style } : style}
      data-image-slot={slot || "image"}
      // The artwork is pending, but the source it will be filled with is kept:
      // it is what tells an admin, and the tests, which image belongs here.
      data-image-src={src || ""}
      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildSvg(label))}`}
      alt={alt || (slot ? `${slot} — image pending` : "Image pending")}
      loading="lazy"
      decoding="async"
      {...rest}
    />
  );
};

export default PlaceholderImg;
