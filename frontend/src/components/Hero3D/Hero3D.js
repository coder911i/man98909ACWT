import React, { useEffect, useRef, useState } from "react";
import { detectQuality, QUALITY } from "../../three/capabilities";
import "./Hero3D.css";

/**
 * The hero's 3D layer.
 *
 * Three.js is imported dynamically, so the library never enters the initial
 * bundle: a visitor on a slow phone downloads the page first and the scene
 * second (or not at all).
 *
 * The scene renders only while it is on screen and the tab is visible — an
 * off-screen requestAnimationFrame loop is pure battery drain.
 *
 * If WebGL is missing, reduced motion is set, or the chunk fails to load, the
 * component falls back to a CSS poster. The hero's headline, copy and CTAs are
 * ordinary DOM in the parent, so nothing here is load-bearing.
 */
const Hero3D = () => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [quality, setQuality] = useState(null);

  // Probe once, after mount, so the decision reflects the real device.
  useEffect(() => {
    setQuality(detectQuality(window));
  }, []);

  useEffect(() => {
    if (!quality || quality === QUALITY.OFF) return undefined;
    if (!canvasRef.current || !containerRef.current) return undefined;

    let scene = null;
    let cancelled = false;
    let visible = true;

    const applyViewport = () => {
      if (!scene || !containerRef.current) return;
      const { clientWidth, clientHeight } = containerRef.current;
      scene.resize(clientWidth, clientHeight);
    };

    const syncPlayback = () => {
      if (!scene) return;
      if (visible && !document.hidden) scene.start();
      else scene.stop();
    };

    import("../../three/heroScene")
      .then(({ createHeroScene }) => {
        if (cancelled || !canvasRef.current) return;

        scene = createHeroScene(canvasRef.current, { quality });
        applyViewport();
        syncPlayback();
      })
      .catch(() => {
        // A failed chunk load must not leave a blank box: drop to the poster.
        if (!cancelled) setQuality(QUALITY.OFF);
      });

    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries) => {
              visible = entries.some((entry) => entry.isIntersecting);
              syncPlayback();
            },
            { threshold: 0.01 }
          )
        : null;

    if (observer && containerRef.current) observer.observe(containerRef.current);

    const onVisibility = () => syncPlayback();
    const onResize = () => applyViewport();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      if (observer) observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      if (scene) scene.dispose();
    };
  }, [quality]);

  const isOff = quality === QUALITY.OFF;

  return (
    <div
      className={`hero-3d${isOff ? " hero-3d--poster" : ""}`}
      ref={containerRef}
      aria-hidden="true"
    >
      {!isOff && <canvas className="hero-3d-canvas" ref={canvasRef} />}
    </div>
  );
};

export default Hero3D;
