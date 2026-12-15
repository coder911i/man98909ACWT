import React from "react";
import { useThreeScene } from "../../three/useThreeScene";
import "./Featured3D.css";

// Module-level loader: the hook only ever needs a stable reference.
const loadScene = () => import("../../three/featuredScene");

/**
 * Ambient 3D layer behind the featured collection.
 *
 * Decorative only: hidden from assistive tech, never captures a pointer event,
 * and falls back to a CSS poster when WebGL is unavailable or the visitor asked
 * for reduced motion.
 */
const Featured3D = () => {
  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene);

  return (
    <div
      className={`featured-3d${poster ? " featured-3d--poster" : ""}`}
      ref={containerRef}
      aria-hidden="true"
    >
      {ready && <canvas className="featured-3d-canvas" ref={canvasRef} />}
    </div>
  );
};

export default Featured3D;
