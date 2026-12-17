import { useEffect, useRef, useState } from "react";
import { detectQuality, QUALITY } from "./capabilities";

/**
 * Mounts a Three.js scene on a canvas, with every guard the site needs.
 *
 * The scene module is loaded with a dynamic `import()`, so three.js never enters
 * the initial bundle. The scene renders only while it is on screen and the tab
 * is visible — an off-screen requestAnimationFrame loop is pure battery drain.
 *
 * If WebGL is missing, reduced motion is set, or the chunk fails to load, the
 * component reports `poster` mode so the caller can show a CSS stand-in.
 *
 * The scene module must export `createScene(canvas, { quality })` returning
 * `{ start, stop, resize, dispose }`.
 *
 * @param {() => Promise<{createScene: Function}>} loadScene
 * @param {{ key?: string, onSceneReady?: Function, [option: string]: any }} sceneOptions passed to createScene
 * @returns {{ containerRef, canvasRef, quality, poster, ready, sceneApi }}
 */
export const useThreeScene = (loadScene, sceneOptions = {}) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [quality, setQuality] = useState(null);
  const sceneApiRef = useRef(null);

  // Scene options are read at creation time. `optionsKey` is the value that
  // should rebuild the scene (for the product viewer: which image is shown).
  const optionsRef = useRef(sceneOptions);
  optionsRef.current = sceneOptions;
  const optionsKey = sceneOptions.key ?? "";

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

    loadScene()
      .then(({ createScene }) => {
        if (cancelled || !canvasRef.current) return;
        scene = createScene(canvasRef.current, { quality, ...optionsRef.current });
        sceneApiRef.current = scene;
        applyViewport();
        syncPlayback();
        // Notify the caller that the scene API is ready (for click wiring, etc.).
        if (typeof sceneOptions.onSceneReady === "function") {
          sceneOptions.onSceneReady(scene);
        }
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
      sceneApiRef.current = null;
      if (scene) scene.dispose();
    };
    // loadScene is a module-level loader, stable for the life of the component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality, optionsKey]);

  // `quality` is null until detectQuality runs after mount. Before that, `ready` is
  // false and `poster` used to be false too - so the caller rendered neither a canvas
  // nor a poster and the hero was an empty box for the first paint. Treat "not
  // decided yet" as poster: a still frame is always better than a blank rectangle.
  const decided = quality !== null;
  const usable = Boolean(quality) && quality !== QUALITY.OFF;

  return {
    containerRef,
    canvasRef,
    quality,
    poster: !decided || quality === QUALITY.OFF,
    ready: usable,
    sceneApi: sceneApiRef.current,
  };
};

/**
 * The device's 3D capability, for callers that must decide whether to offer a
 * 3D option at all (a toggle that renders the flat image is a dead button).
 */
export const useThreeQuality = () => {
  const [quality, setQuality] = useState(null);

  useEffect(() => {
    setQuality(detectQuality(window));
  }, []);

  return quality;
};

export default useThreeScene;
