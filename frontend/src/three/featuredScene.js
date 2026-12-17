import * as THREE from "three";
import { QUALITY, particleBudget } from "./capabilities";
import { PALETTE } from "./palette";

// Same palette as the hero so the two scenes read as one system.
const { gold: GOLD, ivory: IVORY } = PALETTE;

const MAX_PIXEL_RATIO = 2;

/**
 * The featured-collection scene: a slowly turning gem above a thin ring.
 *
 * Deliberately quieter than the hero — this sits behind a product grid, so it
 * must add depth without competing with the cards. Same discipline as the hero
 * loop: everything allocated once at setup, nothing allocated per frame.
 *
 * Returns { start, stop, resize, dispose }.
 */
export const createScene = (canvas, { quality = QUALITY.HIGH } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isLow,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0.35, 6);

  const group = new THREE.Group();
  scene.add(group);

  const gemGeometry = new THREE.IcosahedronGeometry(1.05, isLow ? 0 : 1);
  const gemMaterial = new THREE.MeshBasicMaterial({
    color: GOLD,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });
  const gem = new THREE.Mesh(gemGeometry, gemMaterial);
  group.add(gem);

  const coreGeometry = new THREE.OctahedronGeometry(0.42, 0);
  const coreMaterial = new THREE.MeshBasicMaterial({
    color: IVORY,
    transparent: true,
    opacity: 0.22,
  });
  const core = new THREE.Mesh(coreGeometry, coreMaterial);
  group.add(core);

  const ringGeometry = new THREE.TorusGeometry(1.7, 0.006, 6, isLow ? 48 : 128);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: GOLD,
    transparent: true,
    opacity: 0.3,
  });
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -1.35;
  group.add(ring);

  // A third of the hero's budget: this is a backdrop, not the focus.
  const budget = Math.floor(particleBudget(quality) / 3);
  let points = null;
  let pointsGeometry = null;
  let pointsMaterial = null;

  if (budget > 0) {
    const positions = new Float32Array(budget * 3);
    for (let i = 0; i < budget; i += 1) {
      const t = (i + 0.5) / budget;
      const phi = Math.acos(1 - 2 * t);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 2.2 + ((i % 5) / 5) * 0.9;

      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
      positions[i * 3 + 1] = Math.cos(phi) * radius * 0.5 + 0.2;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
    }

    pointsGeometry = new THREE.BufferGeometry();
    pointsGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    pointsMaterial = new THREE.PointsMaterial({
      color: IVORY,
      size: isLow ? 0.03 : 0.018,
      transparent: true,
      opacity: 0.55,
      sizeAttenuation: true,
      depthWrite: false,
    });
    points = new THREE.Points(pointsGeometry, pointsMaterial);
    group.add(points);
  }

  let frameId = null;
  let running = false;

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    gem.rotation.y = t * 0.22;
    gem.rotation.x = Math.sin(t * 0.3) * 0.18;
    core.rotation.y = -t * 0.4;
    ring.rotation.z = t * 0.12;
    if (points) points.rotation.y = -t * 0.05;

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
    renderFrame(0);
  };

  const dispose = () => {
    stop();

    [gemGeometry, coreGeometry, ringGeometry, pointsGeometry]
      .filter(Boolean)
      .forEach((geometry) => geometry.dispose());

    [gemMaterial, coreMaterial, ringMaterial, pointsMaterial]
      .filter(Boolean)
      .forEach((material) => material.dispose());

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};
