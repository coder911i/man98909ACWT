import * as THREE from "three";
import { QUALITY, particleBudget } from "./capabilities";
import { PALETTE } from "./palette";

// One palette for both scenes, mirroring the brand tokens in index.css.
const { gold: GOLD, ivory: IVORY, navy: NAVY } = PALETTE;

const MAX_PIXEL_RATIO = 2;

/**
 * Builds the hero scene on a canvas that React owns.
 *
 * The loop is deliberately allocation-free: every vector and matrix is created
 * once, outside the frame callback, so a 60fps hero does not hand the GC a
 * steady stream of garbage. Same discipline as a trading loop — no work in the
 * hot path that can be done at setup.
 *
 * Returns { start, stop, resize, dispose }. `dispose` is the only call that
 * frees GPU memory, and the caller must make it exactly once.
 */
export const createHeroScene = (canvas, { quality = QUALITY.HIGH } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isLow,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 7.5);

  // One group rotates; individual meshes only spin on their own axis. Rotating
  // a single parent keeps the per-frame matrix maths to one update.
  const system = new THREE.Group();
  scene.add(system);

  const coreGeometry = new THREE.IcosahedronGeometry(1.55, isLow ? 0 : 1);
  const coreMaterial = new THREE.MeshBasicMaterial({
    color: GOLD,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  });
  const core = new THREE.Mesh(coreGeometry, coreMaterial);
  system.add(core);

  const innerGeometry = new THREE.OctahedronGeometry(0.72, 0);
  const innerMaterial = new THREE.MeshBasicMaterial({
    color: IVORY,
    transparent: true,
    opacity: 0.16,
  });
  const inner = new THREE.Mesh(innerGeometry, innerMaterial);
  system.add(inner);

  const ringGeometry = new THREE.TorusGeometry(2.35, 0.008, 8, isLow ? 64 : 160);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: GOLD,
    transparent: true,
    opacity: 0.45,
  });
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.rotation.x = Math.PI / 2.6;
  system.add(ring);

  // Particles: positions are generated once into a preallocated Float32Array.
  const budget = particleBudget(quality);
  let particles = null;
  let particleGeometry = null;
  let particleMaterial = null;

  if (budget > 0) {
    const positions = new Float32Array(budget * 3);
    for (let i = 0; i < budget; i += 1) {
      // Deterministic spherical shell — no Math.random in the render path and
      // no clustering at the poles.
      const t = (i + 0.5) / budget;
      const phi = Math.acos(1 - 2 * t);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 3.1 + ((i % 7) / 7) * 1.4;

      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
      positions[i * 3 + 1] = Math.cos(phi) * radius * 0.72;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
    }

    particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    particleMaterial = new THREE.PointsMaterial({
      color: IVORY,
      size: isLow ? 0.035 : 0.022,
      transparent: true,
      opacity: 0.7,
      sizeAttenuation: true,
      depthWrite: false,
    });

    particles = new THREE.Points(particleGeometry, particleMaterial);
    system.add(particles);
  }

  let frameId = null;
  let running = false;

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    system.rotation.y = t * 0.16;
    system.rotation.x = Math.sin(t * 0.22) * 0.12;

    core.rotation.y = t * 0.1;
    inner.rotation.x = -t * 0.25;
    inner.rotation.z = t * 0.18;
    ring.rotation.z = t * 0.09;

    if (particles) particles.rotation.y = -t * 0.045;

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
    // Draw one frame at the new size so a paused scene never looks stretched.
    renderFrame(0);
  };

  const dispose = () => {
    stop();

    [coreGeometry, innerGeometry, ringGeometry, particleGeometry]
      .filter(Boolean)
      .forEach((geometry) => geometry.dispose());

    [coreMaterial, innerMaterial, ringMaterial, particleMaterial]
      .filter(Boolean)
      .forEach((material) => material.dispose());

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose, palette: { GOLD, IVORY, NAVY } };
};
