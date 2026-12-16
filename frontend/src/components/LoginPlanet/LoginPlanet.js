import React from "react";
import { useThreeScene } from "../../three/useThreeScene";
import "./LoginPlanet.css";

// Module-level loader: the hook only needs a stable reference, and the dynamic
// import keeps three.js out of the initial bundle.
const loadScene = () => import("../../three/loginPlanetScene");

/**
 * The login page's 3D backdrop: a slowly turning planet over a starfield.
 *
 * Decorative only — every headline, field and button is ordinary DOM in the
 * parent, so nothing here is load-bearing. Falls back to a CSS poster when
 * WebGL is unavailable, reduced motion is set, or the chunk fails to load.
 */
const LoginPlanet = () => {
  const { containerRef, canvasRef, poster, ready } = useThreeScene(loadScene);

  return (
    <div
      className={`login-planet${poster ? " login-planet--poster" : ""}`}
      ref={containerRef}
      aria-hidden="true"
    >
      {ready && <canvas className="login-planet-canvas" ref={canvasRef} />}
    </div>
  );
};

export default LoginPlanet;
