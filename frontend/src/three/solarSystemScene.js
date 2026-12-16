import * as THREE from "three";
import { QUALITY } from "./capabilities";
import { PALETTE } from "./palette";

const MAX_PIXEL_RATIO = 2;

// The visual system: a glowing sun, nine grahas on tilted golden orbits, and
// constellations scattered on the outer shell. Distances and sizes are composed
// for readability — a true-to-scale solar system is a black frame with one dot.
const PLANETS = [
  { name: "Mercury", radius: 0.075, distance: 1.5, color: 0x9a8f86, speed: 0.40 },
  { name: "Venus", radius: 0.115, distance: 1.95, color: 0xd8b878, speed: 0.31 },
  { name: "Earth", radius: 0.13, distance: 2.45, color: 0x3f7fd0, speed: 0.25 },
  { name: "Mars", radius: 0.1, distance: 2.95, color: 0xb5603a, speed: 0.20 },
  { name: "Jupiter", radius: 0.27, distance: 3.75, color: 0xc9a06a, speed: 0.14 },
  { name: "Saturn", radius: 0.22, distance: 4.45, color: 0xd9c48a, speed: 0.11, ring: true },
  { name: "Uranus", radius: 0.16, distance: 5.15, color: 0x6fb7c4, speed: 0.085 },
  { name: "Neptune", radius: 0.15, distance: 5.8, color: 0x3b5fa8, speed: 0.068 },
  // The ninth is the brand's own note: a cut gem among the planets.
  { name: "Emerald", radius: 0.13, distance: 6.4, color: 0x3f9b6b, speed: 0.055 }
];

/** A soft radial glow, generated once — no image asset to download. */
const makeGlowTexture = () => {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  // Some environments have no 2D context. Returning null lets the caller skip the
  // glow rather than throwing and losing the whole scene.
  if (!ctx) return null;

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255, 236, 170, 1)");
  gradient.addColorStop(0.28, "rgba(255, 196, 64, 0.75)");
  gradient.addColorStop(0.62, "rgba(226, 148, 26, 0.22)");
  gradient.addColorStop(1, "rgba(226, 148, 26, 0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/**
 * The opening solar system.
 *
 * Reuses the same lifecycle contract as the other scenes
 * ({ start, stop, resize, dispose }) so `useThreeScene` drives it — no second
 * copy of the mount/teardown logic.
 *
 * Everything is allocated once at setup; the frame loop only writes to existing
 * objects, so a 60fps hero does not hand the GC a stream of garbage.
 */
export const createScene = (canvas, { quality = QUALITY.HIGH } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isLow,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 200);
  camera.position.set(0, 4.6, 12.5);
  camera.lookAt(0, 0, 0);

  // The whole system is tipped so the orbits read as ellipses, the way the eye
  // expects a sky chart to sit on the page.
  const system = new THREE.Group();
  system.rotation.x = THREE.MathUtils.degToRad(-66);
  scene.add(system);

  // ---------------------------------------------------------------- the sun
  const sunGeometry = new THREE.SphereGeometry(0.78, isLow ? 24 : 48, isLow ? 18 : 32);
  const sunMaterial = new THREE.MeshBasicMaterial({ color: 0xffc23c });
  const sun = new THREE.Mesh(sunGeometry, sunMaterial);
  scene.add(sun);

  const glowTexture = makeGlowTexture();
  let glow = null;
  let glowMaterial = null;

  if (glowTexture) {
    glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(isLow ? 5.2 : 6.4);
    scene.add(glow);
  }

  // ------------------------------------------------------------- the planets
  const bodies = PLANETS.map((planet) => {
    const geometry = new THREE.SphereGeometry(planet.radius, isLow ? 12 : 24, isLow ? 10 : 18);
    const material = new THREE.MeshBasicMaterial({ color: planet.color });
    const mesh = new THREE.Mesh(geometry, material);

    const pivot = new THREE.Object3D();
    mesh.position.x = planet.distance;
    pivot.add(mesh);
    system.add(pivot);

    // A golden ellipse per planet: the single strongest cue that this is a
    // system rather than floating dots.
    const orbitGeometry = new THREE.RingGeometry(
      planet.distance - 0.006,
      planet.distance + 0.006,
      isLow ? 64 : 160
    );
    const orbitMaterial = new THREE.MeshBasicMaterial({
      color: PALETTE.gold,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide
    });
    const orbit = new THREE.Mesh(orbitGeometry, orbitMaterial);
    orbit.rotation.x = Math.PI / 2;
    system.add(orbit);

    let ringGeometry = null;
    let ringMaterial = null;
    if (planet.ring) {
      ringGeometry = new THREE.RingGeometry(planet.radius * 1.5, planet.radius * 2.1, isLow ? 32 : 64);
      ringMaterial = new THREE.MeshBasicMaterial({
        color: 0xd9c48a,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = Math.PI / 2.3;
      mesh.add(ring);
    }

    return { pivot, mesh, geometry, material, orbitGeometry, orbitMaterial, ringGeometry, ringMaterial, speed: planet.speed };
  });

  // -------------------------------------------------------------- star field
  const starBudget = isLow ? 500 : 2200;
  const starPositions = new Float32Array(starBudget * 3);
  for (let i = 0; i < starBudget; i += 1) {
    const t = (i + 0.5) / starBudget;
    const phi = Math.acos(1 - 2 * t);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 16 + ((i % 13) / 13) * 26;

    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[i * 3 + 1] = Math.cos(phi) * radius * 0.6;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({
    color: PALETTE.ivory,
    size: isLow ? 0.06 : 0.04,
    transparent: true,
    opacity: 0.7,
    sizeAttenuation: true,
    depthWrite: false
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  // ------------------------------------------------------------ constellations
  // Short gold line clusters on the outer shell. They are the cheapest way to
  // make the sky feel charted rather than empty.
  const constellationCount = isLow ? 4 : 7;
  const segmentsPerCluster = 5;
  const constellationPositions = new Float32Array(constellationCount * segmentsPerCluster * 6);

  let write = 0;
  for (let c = 0; c < constellationCount; c += 1) {
    const anchorTheta = (c / constellationCount) * Math.PI * 2 + 0.4;
    const anchorPhi = 0.55 + ((c % 3) / 3) * 0.9;
    const shell = 11 + (c % 4);

    let px = Math.sin(anchorPhi) * Math.cos(anchorTheta) * shell;
    let py = Math.cos(anchorPhi) * shell * 0.7;
    let pz = Math.sin(anchorPhi) * Math.sin(anchorTheta) * shell;

    for (let s = 0; s < segmentsPerCluster; s += 1) {
      const nx = px + Math.sin(c + s) * 0.85;
      const ny = py + Math.cos(c * 2 + s) * 0.6;
      const nz = pz + Math.sin(c * 3 + s) * 0.85;

      constellationPositions[write] = px;
      constellationPositions[write + 1] = py;
      constellationPositions[write + 2] = pz;
      constellationPositions[write + 3] = nx;
      constellationPositions[write + 4] = ny;
      constellationPositions[write + 5] = nz;
      write += 6;

      px = nx;
      py = ny;
      pz = nz;
    }
  }

  const constellationGeometry = new THREE.BufferGeometry();
  constellationGeometry.setAttribute("position", new THREE.BufferAttribute(constellationPositions, 3));
  const constellationMaterial = new THREE.LineBasicMaterial({
    color: PALETTE.gold,
    transparent: true,
    opacity: 0.35
  });
  const constellations = new THREE.LineSegments(constellationGeometry, constellationMaterial);
  scene.add(constellations);

  let frameId = null;
  let running = false;

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    sun.rotation.y = t * 0.05;
    // A slow breath in the glow keeps the sun feeling alive without pulsing.
    if (glow) glow.scale.setScalar((isLow ? 5.2 : 6.4) * (1 + Math.sin(t * 0.6) * 0.025));
    stars.rotation.y = t * 0.006;

    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i];
      body.pivot.rotation.y = t * body.speed;
      body.mesh.rotation.y = t * 0.4;
    }

    // A very slow camera drift keeps the frame alive without motion sickness.
    camera.position.x = Math.sin(t * 0.05) * 1.1;
    camera.position.y = 4.6 + Math.sin(t * 0.04) * 0.4;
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
      starGeometry,
      constellationGeometry,
      ...bodies.map((body) => body.geometry),
      ...bodies.map((body) => body.orbitGeometry),
      ...bodies.map((body) => body.ringGeometry)
    ];
    geometries.forEach((geometry) => geometry && geometry.dispose());

    const materials = [
      sunMaterial,
      starMaterial,
      constellationMaterial,
      ...bodies.map((body) => body.material),
      ...bodies.map((body) => body.orbitMaterial),
      ...bodies.map((body) => body.ringMaterial)
    ];
    materials.forEach((material) => material && material.dispose());

    if (glowTexture) glowTexture.dispose();
    if (glowMaterial) glowMaterial.dispose();

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};

export const PLANET_NAMES = PLANETS.map((planet) => planet.name);
