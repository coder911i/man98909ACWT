import React from "react";
import { useThreeScene } from "../../three/useThreeScene";
import "./Product3D.css";

const loadScene = () => import("../../three/productScene");

/**
 * The product page's 3D view.
 *
 * Unlike the hero and featured backdrops this one is *content*, not decoration:
 * it replaces the main image, so it carries an accessible label. It shows the
 * product's real photograph on a lit panel — no invented shape.
 *
 * Without WebGL (or with reduced motion) it renders the same photograph, so the
 * toggle never leaves an empty box.
 */
const Product3D = ({ imageUrl, alt }) => {
  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene, {
    key: imageUrl,
    imageUrl,
  });

  if (poster) {
    return (
      <div className="product-3d product-3d--poster">
        <img className="product-3d-poster" src={imageUrl} alt={alt} />
      </div>
    );
  }

  return (
    <div className="product-3d" ref={containerRef} role="img" aria-label={`${alt} — 3D view`}>
      {ready && <canvas className="product-3d-canvas" ref={canvasRef} />}
    </div>
  );
};

export default Product3D;
