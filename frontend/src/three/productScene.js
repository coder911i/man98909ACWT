import * as THREE from "three";
import { QUALITY } from "./capabilities";
import { PALETTE } from "./palette";

const MAX_PIXEL_RATIO = 2;

// The panel oscillates rather than spins: the visitor must be able to read the
// product photo, so a full rotation would be worse than the flat image.
const SWING_RADIANS = 0.42;

/**
 * The product page's 3D view.
 *
 * It presents the product's *real* photograph on a lit panel above a plinth —
 * no invented geometry standing in for the product, because the store has no
 * 3D models and a stylised shape would misrepresent what is being sold.
 *
 * If the texture cannot load (CORS, 404), the panel renders plain and the
 * caller's poster fallback remains the source of truth.
 *
 * Returns { start, stop, resize, dispose }.
 */
export const createScene = (canvas, { quality = QUALITY.HIGH, imageUrl = "" } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isLow,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0.15, 5.2);

  const group = new THREE.Group();
  scene.add(group);

  const panelGeometry = new THREE.PlaneGeometry(2.4, 2.4);
  const panelMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.ivory,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
  });
  const panel = new THREE.Mesh(panelGeometry, panelMaterial);
  group.add(panel);

  const frameGeometry = new THREE.EdgesGeometry(panelGeometry);
  const frameMaterial = new THREE.LineBasicMaterial({
    color: PALETTE.gold,
    transparent: true,
    opacity: 0.55,
  });
  const frame = new THREE.LineSegments(frameGeometry, frameMaterial);
  group.add(frame);

  const plinthGeometry = new THREE.TorusGeometry(1.65, 0.008, 6, isLow ? 48 : 128);
  const plinthMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.gold,
    transparent: true,
    opacity: 0.35,
  });
  const plinth = new THREE.Mesh(plinthGeometry, plinthMaterial);
  plinth.rotation.x = Math.PI / 2;
  plinth.position.y = -1.55;
  group.add(plinth);

  let frameId = null;
  let running = false;
  let lastElapsed = 0;

  const renderFrame = (elapsedMs) => {
    lastElapsed = elapsedMs;
    const t = elapsedMs * 0.001;

    // Ease in and out of the swing so it never snaps at the turning points.
    panel.rotation.y = Math.sin(t * 0.35) * SWING_RADIANS;
    frame.rotation.y = panel.rotation.y;
    panel.rotation.x = Math.sin(t * 0.22) * 0.06;
    frame.rotation.x = panel.rotation.x;

    plinth.rotation.z = t * 0.08;

    renderer.render(scene, camera);
  };

  // Texture is loaded once, from the same origin as the page in production.
  let texture = null;
  let textureLoader = null;

  if (imageUrl) {
    textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin("anonymous");
    textureLoader.load(
      imageUrl,
      (loaded) => {
        texture = loaded;
        texture.colorSpace = THREE.SRGBColorSpace;
        panelMaterial.map = texture;
        panelMaterial.color = new THREE.Color(0xffffff);
        panelMaterial.opacity = 1;
        panelMaterial.needsUpdate = true;
        renderFrame(lastElapsed);
      },
      undefined,
      () => {
        // Keep the plain panel; the caller still has the real image behind it.
        texture = null;
      }
    );
  }

  const loop = (elapsedMs) => {
    if (!running) return;
    renderFrame(elapsedMs);
    frameId = window.requestAnimationFrame(loop);
  };

  const start = () => {
    if (running) return;
    running = true;
    frameId = window.requestAnimationFrame(loop);
  };

  const stop = () => {
    running = false;
    if (frameId !== null) {
      window.cancelAnimationFrame(frameId);
      frameId = null;
    }
  };

  const resize = (width, height) => {
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderFrame(lastElapsed);
  };

  const dispose = () => {
    stop();

    [panelGeometry, frameGeometry, plinthGeometry]
      .filter(Boolean)
      .forEach((geometry) => geometry.dispose());

    [panelMaterial, frameMaterial, plinthMaterial]
      .filter(Boolean)
      .forEach((material) => material.dispose());

    // Textures hold GPU memory just like geometry.
    if (texture) texture.dispose();

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};
