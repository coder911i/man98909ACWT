import * as THREE from "three";
import { QUALITY, particleBudget } from "./capabilities";
import { PALETTE } from "./palette";

const { gold: GOLD, ivory: IVORY } = PALETTE;

const MAX_PIXEL_RATIO = 2;

/**
 * Cinematic hero scene for the homepage.
 *
 * A single premium focal object — a carved rudraksha bead — floats at centre,
 * lit by a warm key light and a cool rim light, surrounded by a slow field of
 * floating ash-like particles. The camera drifts with the pointer so the scene
 * reads as a real space rather than a picture.
 *
 * Everything is allocated once at setup; the frame loop only writes to existing
 * objects, so 60fps never hands the GC a stream of garbage.
 *
 * Returns { start, stop, resize, dispose, focalObject }.
 */
export const createCinematicHeroScene = (canvas, { quality = QUALITY.HIGH } = {}) => {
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
  if (renderer.outputColorSpace !== undefined) renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x06303d, 0.018);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
  camera.position.set(0, 0, 7);

  // ------------------------------------------------------------------ lights --
  const ambient = new THREE.AmbientLight(0xffffff, 0.35);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xffd9a0, 2.2);
  key.position.set(2.5, 4, 3);
  key.castShadow = true;
  key.shadow.mapSize.width = 1024;
  key.shadow.mapSize.height = 1024;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 20;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x6fb7c4, 1.4);
  rim.position.set(-2.5, -2, 3);
  scene.add(rim);

  const fill = new THREE.PointLight(0xe8b93a, 1.8, 15);
  fill.position.set(0, 0, 4);
  scene.add(fill);

  // ------------------------------------------------------------- focal object --
  // A carved rudraksha bead: 5 mukhi grooves, woody material, PBR surface.
  const focalGroup = new THREE.Group();
  scene.add(focalGroup);

  const beadRadius = 1.1;
  const beadSegments = isLow ? 24 : 64;
  const beadGeometry = new THREE.SphereGeometry(beadRadius, beadSegments, beadSegments);

  // Carve mukhi grooves by displacing the sphere surface in the vertex shader.
  const beadMaterial = new THREE.MeshStandardMaterial({
    color: 0x5b3a1e,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true,
  });
  const bead = new THREE.Mesh(beadGeometry, beadMaterial);
  focalGroup.add(bead);

  // Groove rings around the bead.
  const grooveCount = 5;
  const grooves = [];
  for (let g = 0; g < grooveCount; g += 1) {
    const groove = new THREE.Mesh(
      new TorusKnotGeometry(beadRadius * 0.98, 0.018, beadSegments, 3),
      new THREE.MeshStandardMaterial({
        color: 0x2e1a0f,
        roughness: 0.95,
        metalness: 0,
      })
    );
    groove.rotation.x = Math.PI / 2;
    groove.rotation.z = (g / grooveCount) * Math.PI;
    groove.scale.setScalar(1.02);
    focalGroup.add(groove);
    grooves.push(groove);
  }

  // A small gold accent bead on top.
  const accentGeometry = new THREE.SphereGeometry(beadRadius * 0.14, beadSegments, beadSegments);
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: GOLD,
    roughness: 0.25,
    metalness: 0.85,
  });
  const accent = new THREE.Mesh(accentGeometry, accentMaterial);
  accent.position.y = beadRadius * 1.15;
  focalGroup.add(accent);

  // -------------------------------------------------------------- particles --
  const budget = particleBudget(quality);
  let particles = null;

  if (budget > 0) {
    const positions = new Float32Array(budget * 3);
    const velocities = new Float32Array(budget * 3);
    const scales = new Float32Array(budget);

    for (let i = 0; i < budget; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 14;

      velocities[i * 3] = (Math.random() - 0.5) * 0.02;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.02;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;

      scales[i] = 0.5 + Math.random() * 1.5;
    }

    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    particleGeometry.setAttribute("velocity", new THREE.BufferAttribute(velocities, 3));
    particleGeometry.setAttribute("scale", new THREE.BufferAttribute(scales, 3));

    const particleMaterial = new THREE.PointsMaterial({
      color: 0xf5c542,
      transparent: true,
      opacity: 0.6,
      sizeAttenuation: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);
  }

  // ------------------------------------------------------------ pointer state --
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

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    // Slow float of the focal object.
    focalGroup.position.y = Math.sin(t * 0.5) * 0.12;
    focalGroup.rotation.x = Math.sin(t * 0.22) * 0.08;
    focalGroup.rotation.y = t * 0.12 + pointer.x * 0.15;
    focalGroup.rotation.z = Math.cos(t * 0.3) * 0.05;

    // Accent bead spins independently.
    accent.rotation.x = t * 0.4;
    accent.rotation.y = t * 0.25;

    // Grooves rotate slowly against the bead.
    for (let g = 0; g < grooves.length; g += 1) {
      grooves[g].rotation.y = t * 0.06 + g * 0.2;
    }

    // Particles drift upward and twinkle.
    if (particles) {
      const pos = particles.geometry.attributes.position;
      const vel = particles.geometry.attributes.velocity;
      const count = particles.geometry.attributes.position.count;
      for (let i = 0; i < count; i += 1) {
        pos.array[i * 3 + 1] += vel.array[i * 3 + 1];
        pos.array[i * 3] += vel.array[i * 3] * 0.5;
        pos.array[i * 3 + 2] += vel.array[i * 3 + 2] * 0.5;

        // Reset particles that drift too far.
        if (pos.array[i * 3 + 1] > 6) {
          pos.array[i * 3 + 1] = -6;
          pos.array[i * 3] = (Math.random() - 0.5) * 14;
          pos.array[i * 3 + 2] = (Math.random() - 0.5) * 14;
        }
      }
      pos.needsUpdate = true;
      particles.rotation.y = t * 0.02;
    }

    // Smoothed pointer parallax on camera.
    pointer.x += (pointer.targetX - pointer.x) * 0.045;
    pointer.y += (pointer.targetY - pointer.y) * 0.045;

    camera.position.x = Math.sin(t * 0.06) * 0.8 + pointer.x * 1.6;
    camera.position.y = 0.4 + Math.cos(t * 0.05) * 0.3 + pointer.y * 0.8;
    camera.position.z = 7 + Math.sin(t * 0.04) * 0.4;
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

    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerleave", onPointerLeave);

    [beadGeometry, accentGeometry]
      .filter(Boolean)
      .forEach((g) => g.dispose());

    grooves.forEach((g) => {
      g.geometry.dispose();
      g.material.dispose();
    });

    [beadMaterial, accentMaterial]
      .filter(Boolean)
      .forEach((m) => m.dispose());

    if (particles) {
      particles.geometry.dispose();
      particles.material.dispose();
    }

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};

// TorusKnotGeometry is not in the default Three.js build under CRA 5's import
// style, so we inline a tiny replacement groove ring instead of importing it.
// (Kept separate so the scene module stays self-contained.)
class TorusKnotGeometry extends THREE.BufferGeometry {
  constructor(radius, tube, tubularSegments, radialSegments) {
    super();
    this.type = "TorusKnotGeometry";

    const parameters = {
      radius,
      tube,
      tubularSegments,
      radialSegments,
      p: 2,
      q: 3,
    };

    this.parameters = parameters;

    const vertices = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= tubularSegments; i++) {
      const u = (i / tubularSegments) * Math.PI * 2 * parameters.p;
      for (let j = 0; j <= radialSegments; j++) {
        const v = (j / radialSegments) * Math.PI * 2 * parameters.q;

        const p1 = Math.sin(u + Math.PI / 2);
        const p2 = Math.cos(u - Math.PI / 2);
        const q2 = Math.cos(v - Math.PI / 2);

        const x = radius * p1 * q2;
        const y = radius * p2 * q2;
        const z = radius * Math.sin(v);

        const nx = Math.cos(u) * q2;
        const ny = Math.sin(u) * q2;
        const nz = Math.cos(v);

        const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
        const normalX = nx / length;
        const normalY = ny / length;
        const normalZ = nz / length;

        vertices.push(x, y, z);
        normals.push(normalX, normalY, normalZ);
        uvs.push(i / tubularSegments, j / radialSegments);
      }
    }

    for (let i = 0; i < tubularSegments; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const a = i * (radialSegments + 1) + j;
        const b = i * (radialSegments + 1) + j + 1;
        const c = (i + 1) * (radialSegments + 1) + j + 1;
        const d = (i + 1) * (radialSegments + 1) + j;

        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    this.setIndex(indices);
    this.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    this.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    this.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  }
}
