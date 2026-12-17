import * as THREE from "three";
import { QUALITY } from "./capabilities";

/**
 * The Navagraha scene — nine Vedic grahas around a glowing Surya.
 *
 * WHY A SEPARATE SCENE
 * --------------------
 * `solarSystemScene.js` models the eight astronomical planets plus two gem
 * stand-ins, because the shop sells by gemstone. Vedic astrology needs a
 * different set: Surya, Chandra, Mangal, Budh, Guru, Shukra, Shani, Rahu and
 * Ketu. Reusing the planet scene and relabelling it would have produced bodies
 * that do not match their graha (Shani without its ring, Rahu drawn as a solid
 * planet when it is a node), so this is its own scene.
 *
 * Surya is the centre. The other eight orbit it. Rahu and Ketu are lunar nodes,
 * not physical bodies, so they are rendered as dark eclipsed discs with a corona
 * rather than as lit planets — that is the honest way to draw them.
 *
 * Same contract as the other scenes: `createScene(canvas, opts)` returns
 * `{ start, stop, resize, dispose }` and `useThreeScene` drives it.
 */

const MAX_PIXEL_RATIO = 2;

/** The nine grahas. Surya is the centre and is handled separately. */
export const GRAHAS = Object.freeze([
  {
    id: "chandra",
    name: "Chandra",
    vedic: "चंद्र",
    english: "Moon",
    meaning: "Mind, emotion, intuition",
    colour: 0xd8dee9,
    accent: "#d8dee9",
    radius: 0.20,
    distance: 2.35,
    speed: 0.235,
    tilt: 0.09
  },
  {
    id: "mangal",
    name: "Mangal",
    vedic: "मंगल",
    english: "Mars",
    meaning: "Courage, action, energy",
    colour: 0xc1553b,
    accent: "#c1553b",
    radius: 0.19,
    distance: 2.85,
    speed: 0.195,
    tilt: 0.13
  },
  {
    id: "budh",
    name: "Budh",
    vedic: "बुध",
    english: "Mercury",
    meaning: "Intellect, speech, commerce",
    colour: 0x7fa86b,
    accent: "#7fa86b",
    radius: 0.165,
    distance: 3.32,
    speed: 0.165,
    tilt: 0.05
  },
  {
    id: "guru",
    name: "Guru",
    vedic: "गुरु",
    english: "Jupiter",
    meaning: "Wisdom, growth, fortune",
    colour: 0xd9a441,
    accent: "#d9a441",
    radius: 0.44,
    distance: 4.05,
    speed: 0.132,
    tilt: 0.07
  },
  {
    id: "shukra",
    name: "Shukra",
    vedic: "शुक्र",
    english: "Venus",
    meaning: "Love, beauty, pleasure",
    colour: 0xe8d5b0,
    accent: "#e8d5b0",
    radius: 0.245,
    distance: 4.78,
    speed: 0.108,
    tilt: 0.11
  },
  {
    id: "shani",
    name: "Shani",
    vedic: "शनि",
    english: "Saturn",
    meaning: "Discipline, karma, time",
    colour: 0x8f9bb3,
    accent: "#8f9bb3",
    radius: 0.39,
    distance: 5.55,
    speed: 0.088,
    tilt: 0.16,
    ring: true
  },
  {
    id: "rahu",
    name: "Rahu",
    vedic: "राहु",
    english: "North Node",
    meaning: "Ambition, obsession, illusion",
    colour: 0x4a3b6b,
    accent: "#9b7fd4",
    radius: 0.21,
    distance: 6.30,
    speed: 0.070,
    tilt: -0.22,
    node: true
  },
  {
    id: "ketu",
    name: "Ketu",
    vedic: "केतु",
    english: "South Node",
    meaning: "Detachment, liberation, past",
    colour: 0x6b3b3b,
    accent: "#c97b7b",
    radius: 0.185,
    distance: 6.95,
    speed: 0.058,
    tilt: 0.26,
    node: true
  }
]);

export const SURYA = Object.freeze({
  id: "surya",
  name: "Surya",
  vedic: "सूर्य",
  english: "Sun",
  meaning: "Soul, authority, vitality",
  accent: "#f0b64a"
});

/** A tiny deterministic PRNG, so the starfield is identical on every load. */
const makeRandom = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/**
 * Procedural body texture: banding plus noise, tinted to the graha colour.
 * Cheaper and sharper than shipping nine photographs, and it keeps the repo
 * free of binary assets.
 */
const makeBodyTexture = (colour, { bands = 6, seed = 1, contrast = 0.22 } = {}) => {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const random = makeRandom(seed);
  const base = new THREE.Color(colour);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Horizontal bands, the way a gas giant or a rocky body reads at distance.
  for (let i = 0; i < bands; i += 1) {
    const y = (i / bands) * size + random() * 8;
    const h = size / bands * (0.45 + random() * 0.5);
    const shade = new THREE.Color(colour);
    shade.offsetHSL(0, 0, (random() - 0.5) * contrast);
    ctx.fillStyle = `#${shade.getHexString()}`;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, y, size, h);
  }

  // Speckle, so the surface is not flat when the light rakes across it.
  ctx.globalAlpha = 1;
  for (let i = 0; i < 900; i += 1) {
    const shade = new THREE.Color(colour);
    shade.offsetHSL(0, 0, (random() - 0.5) * contrast * 1.6);
    ctx.fillStyle = `#${shade.getHexString()}`;
    const r = 0.6 + random() * 1.8;
    ctx.beginPath();
    ctx.arc(random() * size, random() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
};

/** A soft radial sprite used for the corona, glow and dust. */
const makeGlowTexture = (inner = "rgba(255,225,150,1)", outer = "rgba(255,150,40,0)") => {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, "0.55)"));
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

export const createScene = (canvas, { quality = QUALITY.HIGH, reducedMotion = false } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isLow,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x05060f, 0.028);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 120);
  camera.position.set(0, 2.4, 11.5);
  camera.lookAt(0, 0, 0);

  // Everything created here is registered so dispose can release it.
  const geometries = [];
  const materials = [];
  const textures = [];
  const track = (o) => {
    if (o.geometry) geometries.push(o.geometry);
    if (o.material) materials.push(o.material);
    return o;
  };

  /* ---------------------------------------------------------------- light */
  scene.add(new THREE.AmbientLight(0x334466, 1.1));

  const sunLight = new THREE.PointLight(0xffd08a, 260, 60, 2);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x7fb4ff, 0.7);
  rimLight.position.set(-6, 4, -8);
  scene.add(rimLight);

  /* ------------------------------------------------------------ starfield */
  const starCount = isLow ? 1400 : 3200;
  const starPositions = new Float32Array(starCount * 3);
  const starColours = new Float32Array(starCount * 3);
  const random = makeRandom(20240117);
  const starTint = new THREE.Color();

  for (let i = 0; i < starCount; i += 1) {
    // A shell, so stars sit behind everything rather than inside the orbits.
    const r = 28 + random() * 46;
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi) * 0.6;
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    // Mostly white, occasionally warm or blue, the way a real sky reads.
    const pick = random();
    if (pick > 0.9) starTint.setHex(0xffd9a0);
    else if (pick > 0.78) starTint.setHex(0xa8c8ff);
    else starTint.setHex(0xffffff);
    starColours[i * 3] = starTint.r;
    starColours[i * 3 + 1] = starTint.g;
    starColours[i * 3 + 2] = starTint.b;
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  starGeometry.setAttribute("color", new THREE.BufferAttribute(starColours, 3));
  const starMaterial = new THREE.PointsMaterial({
    size: 0.22,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    sizeAttenuation: true
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);
  geometries.push(starGeometry);
  materials.push(starMaterial);

  /* --------------------------------------------------------------- nebula */
  const nebulaTexture = makeGlowTexture("rgba(120,90,200,1)", "rgba(40,20,90,0)");
  textures.push(nebulaTexture);

  const nebulae = [];
  const nebulaSpecs = [
    { pos: [-14, 6, -22], scale: 26, colour: 0x6a4bb5, opacity: 0.30 },
    { pos: [16, -5, -26], scale: 30, colour: 0x2f6f9e, opacity: 0.24 },
    { pos: [2, 10, -30], scale: 22, colour: 0x8a5a2b, opacity: 0.18 }
  ];

  nebulaSpecs.forEach((spec) => {
    const material = new THREE.SpriteMaterial({
      map: nebulaTexture,
      color: spec.colour,
      transparent: true,
      opacity: isLow ? spec.opacity * 0.6 : spec.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(...spec.pos);
    sprite.scale.setScalar(spec.scale);
    scene.add(sprite);
    nebulae.push(sprite);
    materials.push(material);
  });

  /* ----------------------------------------------------------------- sun */
  const sunGroup = new THREE.Group();
  scene.add(sunGroup);

  const sunGeometry = new THREE.SphereGeometry(1.15, isLow ? 32 : 64, isLow ? 32 : 64);
  const sunTexture = makeBodyTexture(0xffb347, { bands: 10, seed: 7, contrast: 0.3 });
  textures.push(sunTexture);
  const sunMaterial = new THREE.MeshBasicMaterial({ map: sunTexture });
  const sunMesh = new THREE.Mesh(sunGeometry, sunMaterial);
  sunGroup.add(sunMesh);
  geometries.push(sunGeometry);
  materials.push(sunMaterial);

  // Corona: two additive sprites, so the glow falls off rather than clipping.
  const coronaInner = makeGlowTexture("rgba(255,210,120,0.95)", "rgba(255,120,20,0)");
  const coronaOuter = makeGlowTexture("rgba(255,150,60,0.75)", "rgba(255,80,0,0)");
  textures.push(coronaInner, coronaOuter);

  const coronaMaterialInner = new THREE.SpriteMaterial({
    map: coronaInner, transparent: true, opacity: 0.85, depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const coronaSprite = new THREE.Sprite(coronaMaterialInner);
  coronaSprite.scale.setScalar(6.4);
  sunGroup.add(coronaSprite);
  materials.push(coronaMaterialInner);

  const coronaMaterialOuter = new THREE.SpriteMaterial({
    map: coronaOuter, transparent: true, opacity: 0.5, depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const coronaHalo = new THREE.Sprite(coronaMaterialOuter);
  coronaHalo.scale.setScalar(12.5);
  sunGroup.add(coronaHalo);
  materials.push(coronaMaterialOuter);

  /* --------------------------------------------------------------- orbits */
  const orbitMaterial = new THREE.LineBasicMaterial({
    color: 0xc9a227,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });
  materials.push(orbitMaterial);

  GRAHAS.forEach((graha) => {
    const points = [];
    const segments = 128;
    for (let i = 0; i <= segments; i += 1) {
      const a = (i / segments) * Math.PI * 2;
      points.push(new THREE.Vector3(
        Math.cos(a) * graha.distance,
        0,
        Math.sin(a) * graha.distance
      ));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    geometries.push(geometry);
    const line = new THREE.Line(geometry, orbitMaterial);
    line.rotation.x = graha.tilt * 0.35;
    scene.add(line);
  });

  /* ---------------------------------------------------------------- grahas */
  const bodies = [];

  GRAHAS.forEach((graha, index) => {
    const pivot = new THREE.Group();
    // Each orbit is tilted a little, so the system reads as a disc seen at an
    // angle rather than as a flat ring.
    pivot.rotation.x = graha.tilt * 0.35;
    scene.add(pivot);

    const texture = makeBodyTexture(graha.colour, {
      bands: graha.node ? 2 : 7,
      seed: 31 + index * 17,
      contrast: graha.node ? 0.4 : 0.24
    });
    textures.push(texture);

    const geometry = new THREE.SphereGeometry(graha.radius, isLow ? 24 : 48, isLow ? 24 : 48);
    const material = graha.node
      ? new THREE.MeshStandardMaterial({
          map: texture, color: 0x1a1420, roughness: 1, metalness: 0,
          emissive: new THREE.Color(graha.colour), emissiveIntensity: 0.35
        })
      : new THREE.MeshStandardMaterial({ map: texture, roughness: 0.82, metalness: 0.06 });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.x = graha.distance;
    pivot.add(mesh);
    geometries.push(geometry);
    materials.push(material);

    // Nodes get a corona ring so they are visibly not solid planets.
    if (graha.node) {
      const haloMaterial = new THREE.SpriteMaterial({
        map: coronaInner, color: graha.colour, transparent: true,
        opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const halo = new THREE.Sprite(haloMaterial);
      halo.scale.setScalar(graha.radius * 5.2);
      mesh.add(halo);
      materials.push(haloMaterial);
    }

    // Shani keeps its ring; a Saturn without one is not Shani.
    let ringMesh = null;
    if (graha.ring) {
      const ringGeometry = new THREE.RingGeometry(graha.radius * 1.5, graha.radius * 2.5, isLow ? 32 : 96);
      const ringMaterial = new THREE.MeshBasicMaterial({
        color: 0xc9a227, side: THREE.DoubleSide, transparent: true, opacity: 0.42
      });
      ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
      ringMesh.rotation.x = Math.PI / 2.4;
      mesh.add(ringMesh);
      geometries.push(ringGeometry);
      materials.push(ringMaterial);
    }

    bodies.push({
      ...graha,
      pivot,
      mesh,
      ringMesh,
      phase: (index / GRAHAS.length) * Math.PI * 2,
      baseDistance: graha.distance
    });
  });

  /* --------------------------------------------------------------- camera */
  // Mouse parallax target, eased every frame so the camera never snaps.
  const pointer = { x: 0, y: 0 };
  const cameraTarget = { x: 0, y: 2.4, z: 11.5 };

  const onPointerMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  };

  const onPointerLeave = () => {
    pointer.x = 0;
    pointer.y = 0;
  };

  canvas.addEventListener("pointermove", onPointerMove, { passive: true });
  canvas.addEventListener("pointerleave", onPointerLeave, { passive: true });

  /* ----------------------------------------------------------------- loop */
  let frameId = 0;
  let running = false;
  let lastTime = 0;
  let elapsed = 0;

  const renderFrame = (time) => {
    if (!running) return;
    frameId = requestAnimationFrame(renderFrame);

    const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0.016;
    lastTime = time;
    // With reduced motion the system is drawn once and left still.
    if (!reducedMotion) elapsed += delta;

    const t = elapsed;

    // Sun breathes very slightly; even a star should not look frozen.
    if (!reducedMotion) {
      const pulse = 1 + Math.sin(t * 0.6) * 0.012;
      sunMesh.scale.setScalar(pulse);
      coronaSprite.scale.setScalar(6.4 * pulse);
    }

    sunMesh.rotation.y = t * 0.05;

    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i];
      body.pivot.rotation.y = t * body.speed + body.phase;
      body.mesh.rotation.y = t * 0.4;
      if (body.ringMesh) body.ringMesh.rotation.z = t * 0.06;
    }

    if (!reducedMotion) {
      // Parallax: the starfield drifts less than the camera, which is what sells
      // the depth. Nebulae drift least of all.
      cameraTarget.x = pointer.x * 1.15;
      cameraTarget.y = 2.4 - pointer.y * 0.75;
      camera.position.x += (cameraTarget.x - camera.position.x) * 0.045;
      camera.position.y += (cameraTarget.y - camera.position.y) * 0.045;
      camera.lookAt(0, 0, 0);

      stars.rotation.y = t * 0.006 + pointer.x * 0.05;
      stars.rotation.x = pointer.y * 0.03;
      nebulae.forEach((sprite, i) => {
        sprite.position.x += Math.sin(t * 0.08 + i) * 0.004;
      });
    }

    renderer.render(scene, camera);
  };

  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Pull back on narrow screens so the outer orbits stay in frame.
    camera.position.z = width < 700 ? 15.5 : 11.5;
    camera.updateProjectionMatrix();
    if (reducedMotion) renderer.render(scene, camera);
  };

  const start = () => {
    if (running) return;
    running = true;
    lastTime = 0;
    // A single still frame is all reduced motion needs.
    if (reducedMotion) {
      renderer.render(scene, camera);
      return;
    }
    frameId = requestAnimationFrame(renderFrame);
  };

  const stop = () => {
    running = false;
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
  };

  const dispose = () => {
    stop();
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    geometries.forEach((g) => g && g.dispose());
    materials.forEach((m) => m && m.dispose());
    textures.forEach((t) => t && t.dispose());
    renderer.dispose();
  };

  resize();

  return { start, stop, resize, dispose, camera, scene };
};

export const GRAHA_NAMES = GRAHAS.map((g) => g.name);
