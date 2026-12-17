import * as THREE from "three";
import { QUALITY } from "./capabilities";
import { PALETTE } from "./palette";
import {
  makeGlowTexture,
  makePlanetTexture,
  makeRingTexture,
  makeSunRaysTexture,
  makeStarTexture,
  makeNebulaTexture,
  makeSunTexture,
} from "./planetTextures";

const MAX_PIXEL_RATIO = 2;

/**
 * Vedic astrology mapping: each astronomical body is paired with its Navagraha
 * identity. Rahu and Ketu are the lunar nodes — shadow planets with no physical
 * body, rendered as dark nodes on the Moon's orbital path.
 */
const NAVAGRAHA_MAP = {
  Surya: { vedic: "Surya", graha: "Sun", element: "Fire", color: 0xffd9a0, gem: "Ruby" },
  Chandra: { vedic: "Chandra", graha: "Moon", element: "Water", color: 0xffffff, gem: "Pearl" },
  Mangal: { vedic: "Mangal", graha: "Mars", element: "Fire", color: 0xff6b35, gem: "Coral" },
  Budh: { vedic: "Budh", graha: "Mercury", element: "Earth", color: 0xa8c0c0, gem: "Emerald" },
  Guru: { vedic: "Guru", graha: "Jupiter", element: "Ether", color: 0xffd27f, gem: "Yellow Sapphire" },
  Shukra: { vedic: "Shukra", graha: "Venus", element: "Water", color: 0xf8e7a1, gem: "Diamond" },
  Shani: { vedic: "Shani", graha: "Saturn", element: "Air", color: 0x4a4e69, gem: "Blue Sapphire" },
  Rahu: { vedic: "Rahu", graha: "North Node", element: "Air", color: 0x2d3436, gem: "Hessonite" },
  Ketu: { vedic: "Ketu", graha: "South Node", element: "Fire", color: 0x6c5b7b, gem: "Cat's Eye" },
};

/**
 * Hero solar system scene for the homepage.
 *
 * A glowing Sun at centre, the nine Navagrahas on tilted golden orbits, an
 * asteroid belt between Mars and Jupiter, a star field, nebulae and
 * constellations. Supports pointer hover, click-to-select, scroll-driven zoom,
 * camera reset and fullscreen toggle.
 *
 * Returns { start, stop, resize, dispose, selectGraha, setCameraDistance }.
 */
export const createScene = (
  canvas,
  {
    quality = QUALITY.HIGH,
    onGrahaSelect,
    onGrahaHover,
    onGrahaClick,
  } = {}
) => {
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
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x02040a, 0.0015);

  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 500);
  camera.position.set(0, 5.4, 17);
  camera.lookAt(0, 2.6, 0);

  // Camera distance driven by scroll; lerped each frame for smooth easing.
  let targetDistance = 17;
  let currentDistance = 17;

  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  const onPointerMove = (event) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointer.targetX = (event.clientX / w) * 2 - 1;
    pointer.targetY = (event.clientY / h) * 2 - 1;
    pointerNdc.x = pointer.targetX;
    pointerNdc.y = -(event.clientY / h) * 2 + 1;
  };

  const onPointerLeave = () => {
    pointer.targetX = 0;
    pointer.targetY = 0;
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerleave", onPointerLeave, { passive: true });

  const onCanvasClick = (event) => {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
    const hit = raycaster
      .intersectObjects(
        bodies
          .map((b) => b.mesh)
          .filter(Boolean),
        false
      )[0];
    if (hit && typeof onGrahaClick === "function") {
      onGrahaClick(hit.object.userData.grahaKey);
    }
  };
  canvas.addEventListener("click", onCanvasClick);

  // Scroll wheel / touchpad drives camera distance (zoom).
  const onWheel = (event) => {
    event.preventDefault();
    const delta = event.deltaY * -0.02;
    targetDistance = Math.min(Math.max(targetDistance + delta, 6), 40);
  };
  window.addEventListener("wheel", onWheel, { passive: false });

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(-2, -2);
  let hovered = null;
  let selected = null;

  const textures = [];
  const track = (texture) => {
    if (texture) textures.push(texture);
    return texture;
  };

  const starTexture = track(makeStarTexture(THREE, { size: isLow ? 32 : 64 }));

  const system = new THREE.Group();
  system.rotation.x = THREE.MathUtils.degToRad(-66);
  scene.add(system);

  // ---------------------------------------------------------------- the sun
  const sunTexture = track(makeSunTexture(THREE, { size: isLow ? 256 : 512, low: isLow }));
  const sunGeometry = new THREE.SphereGeometry(1.5, isLow ? 32 : 96, isLow ? 24 : 72);
  const sunMaterial = new THREE.MeshBasicMaterial({
    map: sunTexture || null,
    color: sunTexture ? 0xffffff : 0xffc23c,
  });
  const sun = new THREE.Mesh(sunGeometry, sunMaterial);
  scene.add(sun);

  const sunLight = new THREE.PointLight(0xffd9a0, 12, 120, 1.0);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);
  scene.add(new THREE.AmbientLight(0x4a5568, 1.2));

  const fill = new THREE.DirectionalLight(0xbfe4ff, 0.7);
  fill.position.set(4, 6, 12);
  scene.add(fill);

  const glowTexture = track(makeGlowTexture(THREE, { size: 256 }));
  const coronaTexture = track(
    makeGlowTexture(THREE, {
      size: 256,
      stops: [
        [0, "rgba(255, 214, 130, 0.55)"],
        [0.4, "rgba(255, 170, 60, 0.22)"],
        [0.72, "rgba(226, 120, 20, 0.06)"],
        [1, "rgba(226, 120, 20, 0)"],
      ],
    })
  );

  let glow = null;
  let glowMaterial = null;
  let corona = null;
  let coronaMaterial = null;

  if (glowTexture) {
    glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(isLow ? 4.8 : 5.6);
    scene.add(glow);
  }

  const raysTexture = track(makeSunRaysTexture(THREE, { size: isLow ? 256 : 512, low: isLow }));
  let rays = null;
  let raysMaterial = null;
  if (raysTexture) {
    raysMaterial = new THREE.SpriteMaterial({
      map: raysTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.5,
    });
    rays = new THREE.Sprite(raysMaterial);
    rays.scale.setScalar(isLow ? 9 : 11);
    scene.add(rays);
  }

  if (coronaTexture) {
    coronaMaterial = new THREE.SpriteMaterial({
      map: coronaTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    corona = new THREE.Sprite(coronaMaterial);
    corona.scale.setScalar(isLow ? 10 : 13);
    scene.add(corona);
  }

  // -------------------------------------------------------------- planets
  const ringTexture = track(makeRingTexture(THREE, { size: isLow ? 256 : 512, low: isLow }));

  // Astronomical planet data (distance, radius, speed) — scaled for readability.
  const ASTRO = {
    Mercury: { radius: 0.14, distance: 1.8, speed: 0.42, color: 0x8d8378 },
    Venus: { radius: 0.21, distance: 2.25, speed: 0.33, color: 0xe6c88a },
    Earth: { radius: 0.24, distance: 2.75, speed: 0.27, color: 0x2f7fd0 },
    Mars: { radius: 0.19, distance: 3.3, speed: 0.22, color: 0xb5603a },
    Jupiter: { radius: 0.5, distance: 4.2, speed: 0.16, color: 0xd8c4a0 },
    Saturn: { radius: 0.42, distance: 5.0, speed: 0.13, color: 0xe8d9b0, ring: true },
    Uranus: { radius: 0.29, distance: 5.8, speed: 0.095, color: 0x8fd3dd },
    Neptune: { radius: 0.27, distance: 6.5, speed: 0.08, color: 0x2f4f8f },
  };

  // Navagraha order: Surya (Sun), Chandra (Moon), Mangal (Mars), Budh (Mercury),
  // Guru (Jupiter), Shukra (Venus), Shani (Saturn), Rahu, Ketu.
  const GRAHAS = [
    { key: "Surya", name: "Surya", graha: "Sun", distance: 0, radius: 1.5, speed: 0, color: 0xffd9a0, isSun: true, gem: "Ruby" },
    { key: "Chandra", name: "Chandra", graha: "Moon", distance: 2.0, radius: 0.16, speed: 0.3, color: 0xffffff, gem: "Pearl" },
    { key: "Mangal", name: "Mangal", graha: "Mars", distance: 3.3, radius: 0.19, speed: 0.22, color: 0xff6b35, gem: "Coral" },
    { key: "Budh", name: "Budh", graha: "Mercury", distance: 1.8, radius: 0.14, speed: 0.42, color: 0xa8c0c0, gem: "Emerald" },
    { key: "Guru", name: "Guru", graha: "Jupiter", distance: 4.2, radius: 0.5, speed: 0.16, color: 0xffd27f, gem: "Yellow Sapphire" },
    { key: "Shukra", name: "Shukra", graha: "Venus", distance: 2.25, radius: 0.21, speed: 0.33, color: 0xf8e7a1, gem: "Diamond" },
    { key: "Shani", name: "Shani", graha: "Saturn", distance: 5.0, radius: 0.42, speed: 0.13, color: 0x4a4e69, gem: "Blue Sapphire", hasRing: true },
    { key: "Rahu", name: "Rahu", graha: "North Node", distance: 3.3, radius: 0.13, speed: 0.18, color: 0x2d3436, shadow: true, gem: "Hessonite" },
    { key: "Ketu", name: "Ketu", graha: "South Node", distance: 2.0, radius: 0.11, speed: -0.14, color: 0x6c5b7b, shadow: true, gem: "Cat's Eye" },
  ];

  const bodies = GRAHAS.map((g, i) => {
    const isSun = g.isSun;
    const textureKey = g.shadow ? "shadow" : g.name.toLowerCase();
    const texture = isSun
      ? null
      : track(
          makePlanetTexture(THREE, textureKey, {
            size: isLow ? 128 : 512,
            low: isLow,
          })
        );

    const geometry = new THREE.SphereGeometry(
      g.radius,
      isLow ? 16 : 48,
      isLow ? 12 : 36
    );

    let material;
    if (g.shadow) {
      // Rahu / Ketu: dark, headless / bodiless nodes.
      material = new THREE.MeshStandardMaterial({
        color: g.color,
        roughness: 0.95,
        metalness: 0.05,
        emissive: new THREE.Color(0x050505),
      });
    } else if (isSun) {
      material = sunMaterial;
    } else {
      material = new THREE.MeshStandardMaterial({
        map: texture || null,
        color: texture ? 0xffffff : g.color,
        roughness: 0.8,
        metalness: 0.05,
        flatShading: false,
      });
    }

    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.grahaKey = g.key;
    mesh.userData.grahaName = g.name;
    mesh.userData.graha = g.graha;
    mesh.userData.element = g.element || "";
    mesh.userData.gem = g.gem || "";
    mesh.userData.shadow = Boolean(g.shadow);
    mesh.userData.hoverTarget = 1;

    const pivot = new THREE.Object3D();
    if (!isSun) {
      pivot.rotation.x = THREE.MathUtils.degToRad((i * 13) % 9 - 4.5);
      mesh.position.x = g.distance;
      pivot.add(mesh);
      system.add(pivot);

      // Golden orbit ring.
      const orbitGeometry = new THREE.RingGeometry(
        g.distance - 0.006,
        g.distance + 0.006,
        isLow ? 72 : 160
      );
      const orbitMaterial = new THREE.MeshBasicMaterial({
        color: PALETTE.gold,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const orbit = new THREE.Mesh(orbitGeometry, orbitMaterial);
      orbit.rotation.x = Math.PI / 2 + THREE.MathUtils.degToRad((i * 13) % 9 - 4.5);
      system.add(orbit);

      // Saturn's rings.
      if (g.hasRing && ringTexture) {
        const ringGeo = new THREE.RingGeometry(
          g.radius * 1.35,
          g.radius * 2.4,
          isLow ? 48 : 128
        );
        const ringMat = new THREE.MeshStandardMaterial({
          map: ringTexture,
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          roughness: 0.9,
          metalness: 0,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2.1;
        ring.rotation.y = 0.12;
        mesh.add(ring);
      }
    } else {
      scene.add(mesh);
    }

    // Asteroid belt: between Mars and Jupiter orbits.
    let asteroids = null;
    if (g.key === "Mangal") {
      const asteroidCount = isLow ? 60 : 160;
      const positions = new Float32Array(asteroidCount * 3);
      const scales = new Float32Array(asteroidCount);
      const random = (() => {
        let s = 0x12345;
        return () => {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      })();
      for (let a = 0; a < asteroidCount; a += 1) {
        const angle = random() * Math.PI * 2;
        const r = 3.3 + random() * 0.8;
        const incl = (random() - 0.5) * 0.6;
        positions[a * 3] = Math.cos(angle) * r;
        positions[a * 3 + 1] = Math.sin(incl) * 0.3;
        positions[a * 3 + 2] = Math.sin(angle) * r;
        scales[a] = 0.02 + random() * 0.05;
      }
      const asteroidGeometry = new THREE.BufferGeometry();
      asteroidGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3)
      );
      asteroidGeometry.setAttribute(
        "scale",
        new THREE.BufferAttribute(scales, 1)
      );
      const asteroidMaterial = new THREE.PointsMaterial({
        color: 0x8d8378,
        size: 0.04,
        transparent: true,
        opacity: 0.6,
        sizeAttenuation: true,
        depthWrite: false,
      });
      asteroids = new THREE.Points(asteroidGeometry, asteroidMaterial);
      system.add(asteroids);
    }

    return {
      pivot,
      mesh,
      geometry,
      material,
      speed: g.speed,
      phase: (i * 2.1) % (Math.PI * 2),
      asteroids,
      isSun,
      shadow: Boolean(g.shadow),
    };
  });

  // -------------------------------------------------------------- star field
  const starBudget = isLow ? 700 : 2500;
  const starPositions = new Float32Array(starBudget * 3);
  const starColors = new Float32Array(starBudget * 3);
  const starColor = new THREE.Color();

  for (let i = 0; i < starBudget; i += 1) {
    const t = (i + 0.5) / starBudget;
    const phi = Math.acos(1 - 2 * t);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 22 + (i % 19) * (38 / 19);

    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[i * 3 + 1] = Math.cos(phi) * radius * 0.7;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;

    const warm = i % 11 === 0;
    starColor.setHex(warm ? 0xffd9a0 : i % 7 === 0 ? 0xbfd4ff : 0xffffff);
    starColors[i * 3] = starColor.r;
    starColors[i * 3 + 1] = starColor.g;
    starColors[i * 3 + 2] = starColor.b;
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  starGeometry.setAttribute("color", new THREE.BufferAttribute(starColors, 3));

  const starMaterial = new THREE.PointsMaterial({
    size: isLow ? 0.12 : 0.08,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
    vertexColors: true,
    map: starTexture || null,
    alphaTest: 0.02,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  // -------------------------------------------------------------- nebula
  const nebulaTexture = track(makeNebulaTexture(THREE, { size: isLow ? 256 : 512 }));
  const nebulaMaterial = nebulaTexture
    ? new THREE.SpriteMaterial({
        map: nebulaTexture,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.8,
      })
    : null;

  const nebulae = [];
  if (nebulaMaterial) {
    const placements = isLow ? [[-24, 8, -36, 48]] : [
      [-28, 10, -40, 56],
      [26, -8, -44, 62],
    ];
    for (const [x, y, z, scale] of placements) {
      const sprite = new THREE.Sprite(nebulaMaterial);
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(scale);
      scene.add(sprite);
      nebulae.push(sprite);
    }
  }

  // ---------------------------------------------------------- constellations
  const constellationCount = isLow ? 4 : 8;
  const segmentsPerCluster = 5;
  const constellationPositions = new Float32Array(
    constellationCount * segmentsPerCluster * 6
  );
  const vertexCount = constellationCount * (segmentsPerCluster + 1);
  const constellationVertices = new Float32Array(vertexCount * 3);

  let write = 0;
  let vertexWrite = 0;
  for (let c = 0; c < constellationCount; c += 1) {
    const anchorTheta = (c / constellationCount) * Math.PI * 2 + 0.4;
    const anchorPhi = 0.55 + ((c % 3) / 3) * 0.9;
    const shell = 13 + (c % 4);

    let px = Math.sin(anchorPhi) * Math.cos(anchorTheta) * shell;
    let py = Math.cos(anchorPhi) * shell * 0.7;
    let pz = Math.sin(anchorPhi) * Math.sin(anchorTheta) * shell;

    constellationVertices[vertexWrite] = px;
    constellationVertices[vertexWrite + 1] = py;
    constellationVertices[vertexWrite + 2] = pz;
    vertexWrite += 3;

    for (let s = 0; s < segmentsPerCluster; s += 1) {
      const nx = px + Math.sin(c + s) * 0.95;
      const ny = py + Math.cos(c * 2 + s) * 0.7;
      const nz = pz + Math.sin(c * 3 + s) * 0.95;

      constellationPositions[write] = px;
      constellationPositions[write + 1] = py;
      constellationPositions[write + 2] = pz;
      constellationPositions[write + 3] = nx;
      constellationPositions[write + 4] = ny;
      constellationPositions[write + 5] = nz;
      write += 6;

      constellationVertices[vertexWrite] = nx;
      constellationVertices[vertexWrite + 1] = ny;
      constellationVertices[vertexWrite + 2] = nz;
      vertexWrite += 3;

      px = nx;
      py = ny;
      pz = nz;
    }
  }

  const constellationGeometry = new THREE.BufferGeometry();
  constellationGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(constellationPositions, 3)
  );
  const constellationMaterial = new THREE.LineBasicMaterial({
    color: PALETTE.gold,
    transparent: true,
    opacity: 0.38,
  });
  const constellations = new THREE.LineSegments(
    constellationGeometry,
    constellationMaterial
  );
  scene.add(constellations);

  const constellationStarGeometry = new THREE.BufferGeometry();
  constellationStarGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(constellationVertices, 3)
  );
  const constellationStarMaterial = new THREE.PointsMaterial({
    color: 0xfff3cf,
    size: isLow ? 0.18 : 0.14,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    map: starTexture || null,
    alphaTest: 0.02,
  });
  const constellationStars = new THREE.Points(
    constellationStarGeometry,
    constellationStarMaterial
  );
  scene.add(constellationStars);

  // --------------------------------------------------------------- selection
  const selectGraha = (grahaKey) => {
    selected = grahaKey;
    if (typeof onGrahaSelect === "function") {
      const body = bodies.find((b) => b.mesh && b.mesh.userData.grahaKey === grahaKey);
      if (body) {
        onGrahaSelect({
          key: grahaKey,
          name: body.mesh.userData.grahaName,
          graha: body.mesh.userData.graha,
          element: body.mesh.userData.element,
          gem: body.mesh.userData.gem,
          shadow: body.mesh.userData.shadow,
        });
      }
    }
  };

  const setCameraDistance = (distance) => {
    targetDistance = Math.min(Math.max(distance, 6), 40);
  };

  let frameId = null;
  let running = false;

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    // Ease camera distance toward scroll target.
    currentDistance += (targetDistance - currentDistance) * 0.05;

    sun.rotation.y = t * 0.04;
    if (glow)
      glow.scale.setScalar(
        (isLow ? 4.8 : 5.6) * (1 + Math.sin(t * 0.6) * 0.025)
      );
    if (rays) rays.material.rotation = t * 0.018;
    if (corona)
      corona.scale.setScalar(
        (isLow ? 10 : 13) * (1 + Math.sin(t * 0.32) * 0.02)
      );

    stars.rotation.y = t * 0.004;
    constellations.rotation.y = t * 0.0025;
    constellationStars.rotation.y = t * 0.0025;

    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i];
      if (body.isSun) continue;

      body.pivot.rotation.y = t * body.speed + body.phase;
      body.mesh.rotation.y = t * 0.3;
      if (body.asteroids) body.asteroids.rotation.y = -t * 0.02;

      // Highlight selected graha.
      const targetScale = selected === body.mesh.userData.grahaKey ? 1.25 : 1;
      const hoverTarget = body.mesh.userData.hoverTarget || 1;
      const combined = targetScale * hoverTarget;
      const current = body.mesh.scale.x;
      if (Math.abs(current - combined) > 0.002) {
        const eased = current + (combined - current) * 0.14;
        body.mesh.scale.setScalar(eased);
      }

      // Orbit highlight for selected / hovered.
    }

    // Draw the frame. Without this the scene was built, lit and animated every
    // frame and never shown - a transparent canvas over a dark page, which is
    // exactly the blank hero this fixes.
    renderer.render(scene, camera);
  };

  // Hover raycasting.
  const updateHover = () => {
    if (!hovered && !selected) return;
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster
      .intersectObjects(
        bodies
          .map((b) => b.mesh)
          .filter(Boolean),
        false
      )[0];
    const next = hit ? hit.object : null;

    if (next !== hovered) {
      if (hovered) hovered.userData.hoverTarget = 1;
      hovered = next;
      if (hovered) hovered.userData.hoverTarget = 1.2;
      if (typeof onGrahaHover === "function") {
        onGrahaHover(
          hovered
            ? hovered.userData.grahaKey
            : null
        );
      }
    }

  };

  const loop = (elapsedMs) => {
    if (!running) return;
    updateHover();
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
    window.removeEventListener("wheel", onWheel);
    canvas.removeEventListener("click", onCanvasClick);

    const geometries = [
      sunGeometry,
      starGeometry,
      constellationGeometry,
      constellationStarGeometry,
      ...bodies.map((b) => b.geometry).filter(Boolean),
    ];
    geometries.forEach((g) => g && g.dispose());

    const materials = [
      sunMaterial,
      starMaterial,
      constellationMaterial,
      constellationStarMaterial,
      nebulaMaterial,
      ...bodies.map((b) => b.material).filter(Boolean),
    ];
    materials.forEach((m) => m && m.dispose());

    textures.forEach((t) => t && t.dispose());
    if (raysMaterial) raysMaterial.dispose();
    if (glowMaterial) glowMaterial.dispose();
    if (coronaMaterial) coronaMaterial.dispose();

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  // Size the renderer and set the camera aspect before the first frame. resize()
  // owns both, and nothing called it on construction, so the projection stayed at
  // the default aspect of 1 until a window resize happened to fire.
  resize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height);

  return {
    start,
    stop,
    resize,
    dispose,
    selectGraha,
    setCameraDistance,
    GRAHAS,
  };
};

export const GRAHA_NAMES = [
  "Surya",
  "Chandra",
  "Mangal",
  "Budh",
  "Guru",
  "Shukra",
  "Shani",
  "Rahu",
  "Ketu",
];
