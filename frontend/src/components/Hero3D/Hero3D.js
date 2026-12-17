import React from "react";
import { useThreeScene } from "../../three/useThreeScene";
import "./Hero3D.css";

// Module-level loader: the hook only ever needs a stable reference, and the
// dynamic import keeps three.js out of the initial bundle.
const loadScene = () => import("../../three/heroScene");

/**
 * The hero's 3D layer.
 *
 * Decorative only — the headline, copy and CTAs are ordinary DOM in the parent,
 * so nothing here is load-bearing. Falls back to a CSS poster when WebGL is
 * missing, reduced motion is set, or the chunk fails to load.
 */
const Hero3D = () => {
  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene);

  return (
    <div
      className={`hero-3d${poster ? " hero-3d--poster" : ""}`}
      ref={containerRef}
      aria-hidden="true"
    >
      {ready && <canvas className="hero-3d-canvas" ref={canvasRef} />}
    </div>
  );
};

export default Hero3D;
