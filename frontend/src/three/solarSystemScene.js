import * as THREE from "three";
import { QUALITY } from "./capabilities";
import { PALETTE } from "./palette";

const MAX_PIXEL_RATIO = 2;

// Orbit radii and sizes are compressed from the real solar system: true scale
// would leave every planet a sub-pixel dot. Relative order and relative size are
// preserved, absolute values are readability-driven.
const PLANETS = [
  { name: "Mercury", radius: 0.09, distance: 1.55, color: 0xb9a89a, speed: 0.42, tilt: 0.02 },
  { name: "Venus", radius: 0.14, distance: 2.05, color: 0xd8b878, speed: 0.31, tilt: -0.03 },
  { name: "Earth", radius: 0.15, distance: 2.6, color: 0x4a7fb5, speed: 0.24, tilt: 0.01 },
  { name: "Mars", radius: 0.11, distance: 3.15, color: 0xb5603a, speed: 0.19, tilt: -0.02 },
  { name: "Jupiter", radius: 0.3, distance: 4.05, color: 0xc9a227, speed: 0.13, tilt: 0.03 },
  { name: "Saturn", radius: 0.24, distance: 4.9, color: 0xd9c48a, speed: 0.1, tilt: -0.04 },
];

/**
 * The opening solar system.
 *
 * Reuses the same lifecycle contract as the other scenes
 * ({ start, stop, resize, dispose }) so `useThreeScene` drives it — no second
 * copy of the mount/teardown logic.
 *
 * Everything is allocated once at setup; the frame loop only writes to existing
 * objects, so a 60fps intro does not hand the GC a stream of garbage.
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
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  camera.position.set(0, 3.4, 11.5);
  camera.lookAt(0, 0, 0);

  // ---------------------------------------------------------------- the sun
  const sunGeometry = new THREE.SphereGeometry(0.85, isLow ? 20 : 40, isLow ? 16 : 32);
  const sunMaterial = new THREE.MeshBasicMaterial({ color: PALETTE.gold });
  const sun = new THREE.Mesh(sunGeometry, sunMaterial);
  scene.add(sun);

  // A soft halo sells the "illuminated" look without a real light rig.
  const haloGeometry = new THREE.SphereGeometry(1.05, 24, 16);
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.gold,
    transparent: true,
    opacity: 0.12,
    side: THREE.BackSide,
  });
  scene.add(new THREE.Mesh(haloGeometry, haloMaterial));

  // ------------------------------------------------------------- the planets
  const bodies = PLANETS.map((planet) => {
    const geometry = new THREE.SphereGeometry(
      planet.radius,
      isLow ? 12 : 24,
      isLow ? 10 : 18
    );
    const material = new THREE.MeshBasicMaterial({ color: planet.color });
    const mesh = new THREE.Mesh(geometry, material);

    // The orbit is a parent pivot: rotating it moves the planet around the sun
    // without per-frame trigonometry.
    const pivot = new THREE.Object3D();
    pivot.rotation.x = planet.tilt;
    mesh.position.x = planet.distance;
    pivot.add(mesh);
    scene.add(pivot);

    const orbitGeometry = new THREE.RingGeometry(
      planet.distance - 0.004,
      planet.distance + 0.004,
      isLow ? 48 : 128
    );
    const orbitMaterial = new THREE.MeshBasicMaterial({
      color: PALETTE.ivory,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
    });
    const orbit = new THREE.Mesh(orbitGeometry, orbitMaterial);
    orbit.rotation.x = Math.PI / 2 + planet.tilt;
    scene.add(orbit);

    return { pivot, mesh, geometry, material, orbitGeometry, orbitMaterial, speed: planet.speed };
  });

  // Saturn's ring — one extra detail that makes the scene read as a solar system.
  const saturnRingGeometry = new THREE.RingGeometry(0.32, 0.46, isLow ? 32 : 64);
  const saturnRingMaterial = new THREE.MeshBasicMaterial({
    color: 0xd9c48a,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const saturnRing = new THREE.Mesh(saturnRingGeometry, saturnRingMaterial);
  saturnRing.rotation.x = Math.PI / 2.4;
  bodies[5].mesh.add(saturnRing);

  // ----------------------------------------------------------- star particles
  const budget = isLow ? 350 : 1400;
  const starPositions = new Float32Array(budget * 3);
  for (let i = 0; i < budget; i += 1) {
    const t = (i + 0.5) / budget;
    const phi = Math.acos(1 - 2 * t);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 14 + ((i % 11) / 11) * 22;

    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[i * 3 + 1] = Math.cos(phi) * radius * 0.55;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: PALETTE.ivory,
    size: isLow ? 0.05 : 0.035,
    transparent: true,
    opacity: 0.55,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  let frameId = null;
  let running = false;

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    sun.rotation.y = t * 0.06;
    stars.rotation.y = t * 0.008;

    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i];
      body.pivot.rotation.y = t * body.speed;
      body.mesh.rotation.y = t * 0.5; // slow self-rotation
    }

    // A very slow camera drift keeps the frame alive without motion sickness.
    camera.position.x = Math.sin(t * 0.06) * 0.9;
    camera.position.y = 3.4 + Math.sin(t * 0.045) * 0.35;
    camera.lookAt(0, 0, 0);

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

    const geometries = [
      sunGeometry,
      haloGeometry,
      starGeometry,
      saturnRingGeometry,
      ...bodies.map((body) => body.geometry),
      ...bodies.map((body) => body.orbitGeometry)
    ];
    geometries.forEach((geometry) => geometry && geometry.dispose());

    const materials = [
      sunMaterial,
      haloMaterial,
      starMaterial,
      saturnRingMaterial,
      ...bodies.map((body) => body.material),
      ...bodies.map((body) => body.orbitMaterial)
    ];
    materials.forEach((material) => material && material.dispose());

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};

export const PLANET_NAMES = PLANETS.map((planet) => planet.name);
