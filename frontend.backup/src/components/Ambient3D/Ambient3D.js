import React from "react";
import { useThreeScene } from "../../three/useThreeScene";
import "./Ambient3D.css";

const loadScene = () => import("../../three/ambientScene");

/**
 * The site-wide 3D layer.
 *
 * A fixed, non-interactive field behind every page. It is `aria-hidden` and
 * `pointer-events: none`, so it cannot be read by a screen reader or clicked by
 * accident — it is decoration, and it must not get in the way of the page.
 *
 * When WebGL is missing, motion is reduced, or the chunk fails to load,
 * `useThreeScene` reports poster mode and this renders the CSS gradient instead.
 */
const Ambient3D = () => {
  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene);

  return (
    <div
      className={`ambient-3d${poster ? " ambient-3d--poster" : ""}`}
      ref={containerRef}
      aria-hidden="true"
    >
      {ready && <canvas className="ambient-3d-canvas" ref={canvasRef} />}
    </div>
  );
};

export default Ambient3D;
