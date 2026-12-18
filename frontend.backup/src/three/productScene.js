import * as THREE from "three";
import { QUALITY } from "./capabilities";
import { PALETTE } from "./palette";

const { gold: GOLD, ivory: IVORY } = PALETTE;

const MAX_PIXEL_RATIO = 2;

/**
 * Enhanced product 3D scene.
 *
 * The product photograph sits on a PBR-lit panel above a plinth, with a warm
 * key light and a cool rim light that give the panel real depth. The whole
 * group tilts toward the pointer so the product feels tangible under the
 * cursor.
 *
 * Without WebGL (or reduced motion) the caller renders the flat photograph
 * instead — the toggle never leaves an empty box.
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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (renderer.outputColorSpace !== undefined) renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xf0fbfe, 0.005);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0.15, 5.2);

  const group = new THREE.Group();
  scene.add(group);

  // --------------------------------------------------------------- lights --
  const ambient = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xffd9a0, 1.6);
  key.position.set(2, 4, 3);
  key.castShadow = true;
  key.shadow.mapSize.width = 1024;
  key.shadow.mapSize.height = 1024;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 20;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x33b5d1, 0.9);
  rim.position.set(-2, -2, 3);
  scene.add(rim);

  const fill = new THREE.PointLight(0xe8b93a, 1.2, 15);
  fill.position.set(0, 0, 4);
  scene.add(fill);

  // ------------------------------------------------------------- panel ----
  const panelGeometry = new THREE.PlaneGeometry(2.4, 2.4);
  const panelMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const panel = new THREE.Mesh(panelGeometry, panelMaterial);
  panel.castShadow = true;
  panel.receiveShadow = true;
  group.add(panel);

  // Gold frame around the panel.
  const frameGeometry = new THREE.EdgesGeometry(panelGeometry);
  const frameMaterial = new THREE.LineBasicMaterial({
    color: GOLD,
    transparent: true,
    opacity: 0.5,
  });
  const frame = new THREE.LineSegments(frameGeometry, frameMaterial);
  group.add(frame);

  // Plinth beneath the panel.
  const plinthGeometry = new THREE.TorusGeometry(1.65, 0.008, 6, isLow ? 48 : 128);
  const plinthMaterial = new THREE.MeshStandardMaterial({
    color: GOLD,
    roughness: 0.3,
    metalness: 0.7,
  });
  const plinth = new THREE.Mesh(plinthGeometry, plinthMaterial);
  plinth.rotation.x = Math.PI / 2;
  plinth.position.y = -1.55;
  plinth.receiveShadow = true;
  group.add(plinth);

  // ------------------------------------------------------------ pointer --
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  const onPointerMove = (event) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointer.targetX = (event.clientX / w) * 2 - 1;
    pointer.targetY = (event.clientY / h) * 2 - 1;
  };

  const onPointerLeave = () => {
    pointer.targetX = 0;
    pointer.targetY = 0;
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerleave", onPointerLeave, { passive: true });

  let frameId = null;
  let running = false;
  let lastElapsed = 0;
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
        panelMaterial.needsUpdate = true;
        renderFrame(lastElapsed);
      },
      undefined,
      () => {
        texture = null;
      }
    );
  }

  const renderFrame = (elapsedMs) => {
    lastElapsed = elapsedMs;
    const t = elapsedMs * 0.001;

    // Slow float.
    group.position.y = Math.sin(t * 0.5) * 0.08;

    // Pointer-driven tilt: the panel leans toward the cursor.
    pointer.x += (pointer.targetX - pointer.x) * 0.05;
    pointer.y += (pointer.targetY - pointer.y) * 0.05;

    group.rotation.x = -pointer.y * 0.15;
    group.rotation.y = pointer.x * 0.2;

    plinth.rotation.z = t * 0.06;

    renderer.render(scene, camera);
  };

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

    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerleave", onPointerLeave);

    [panelGeometry, frameGeometry, plinthGeometry]
      .filter(Boolean)
      .forEach((g) => g.dispose());

    [panelMaterial, frameMaterial, plinthMaterial]
      .filter(Boolean)
      .forEach((m) => m.dispose());

    if (texture) texture.dispose();

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};
