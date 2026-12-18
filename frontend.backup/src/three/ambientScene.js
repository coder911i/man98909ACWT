import * as THREE from "three";
import { QUALITY } from "./capabilities";

const MAX_PIXEL_RATIO = 1.75;

/**
 * The site-wide 3D layer.
 *
 * A slow field of translucent aqua orbs and drifting motes behind the page. It is
 * the same material language as the opening sequence, at a fraction of the cost:
 * no textures, no lights, no shadows — just low-poly spheres with a transparent
 * standard material and a points cloud.
 *
 * It sits behind the content and never takes pointer events, so nothing about
 * reading, tapping or scrolling changes. Text stays DOM: rendering copy inside a
 * canvas would cost accessibility, selection, SEO and mobile performance, and buy
 * nothing a background cannot do.
 */
export const createScene = (canvas, { quality = QUALITY.HIGH } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isLow,
    powerPreference: "low-power"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.setClearAlpha(0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
  camera.position.set(0, 0, 14);

  // --------------------------------------------------------------- orbs ----
  // A handful of large, very transparent spheres. Enough to give the page depth;
  // few enough that the fill rate stays cheap on a laptop.
  const orbCount = isLow ? 5 : 9;
  const orbs = [];

  const orbGeometry = new THREE.IcosahedronGeometry(1, isLow ? 1 : 2);

  for (let i = 0; i < orbCount; i += 1) {
    const material = new THREE.MeshStandardMaterial({
      color: i % 3 === 0 ? 0xe8b93a : 0x38d3e8,
      transparent: true,
      opacity: i % 3 === 0 ? 0.10 : 0.13,
      roughness: 0.15,
      metalness: 0.1,
      flatShading: true,
      depthWrite: false
    });

    const mesh = new THREE.Mesh(orbGeometry, material);

    // Spread them wide and far so they read as a field, not as a cluster.
    const angle = (i / orbCount) * Math.PI * 2;
    const radius = 7 + (i % 4) * 2.6;

    mesh.position.set(
      Math.cos(angle) * radius,
      Math.sin(angle * 1.3) * 4.2,
      -6 - (i % 5) * 3.4
    );
    mesh.scale.setScalar(0.7 + (i % 5) * 0.42);

    scene.add(mesh);
    orbs.push({
      mesh,
      material,
      baseY: mesh.position.y,
      drift: 0.12 + (i % 4) * 0.05,
      phase: i * 1.7
    });
  }

  // --------------------------------------------------------------- motes ---
  const moteCount = isLow ? 220 : 620;
  const motePositions = new Float32Array(moteCount * 3);

  for (let i = 0; i < moteCount; i += 1) {
    motePositions[i * 3] = (Math.random() - 0.5) * 42;
    motePositions[i * 3 + 1] = (Math.random() - 0.5) * 26;
    motePositions[i * 3 + 2] = -2 - Math.random() * 22;
  }

  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));

  const moteMaterial = new THREE.PointsMaterial({
    color: 0x0891b2,
    size: isLow ? 0.09 : 0.06,
    transparent: true,
    opacity: 0.42,
    sizeAttenuation: true,
    depthWrite: false
  });

  const motes = new THREE.Points(moteGeometry, moteMaterial);
  scene.add(motes);

  // ------------------------------------------------------------- lighting --
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));

  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(4, 6, 8);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xe8b93a, 0.5);
  rim.position.set(-6, -3, 4);
  scene.add(rim);

  // --------------------------------------------------------------- loop ----
  let frameId = null;
  let running = false;

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    for (let i = 0; i < orbs.length; i += 1) {
      const orb = orbs[i];
      orb.mesh.position.y = orb.baseY + Math.sin(t * orb.drift + orb.phase) * 0.9;
      orb.mesh.rotation.x = t * 0.05 * orb.drift;
      orb.mesh.rotation.y = t * 0.07 * orb.drift;
    }

    motes.rotation.y = t * 0.012;

    // A very slight parallax, so the field is not a static image.
    camera.position.x = Math.sin(t * 0.04) * 0.9;
    camera.position.y = Math.cos(t * 0.03) * 0.6;
    camera.lookAt(0, 0, -8);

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

    orbGeometry.dispose();
    moteGeometry.dispose();
    for (let i = 0; i < orbs.length; i += 1) orbs[i].material.dispose();
    moteMaterial.dispose();

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};
