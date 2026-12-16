import * as THREE from "three";
import { QUALITY } from "./capabilities";
import { PALETTE } from "./palette";
import {
  makeGlowTexture,
  makePlanetTexture,
  makeRingTexture,
  makeSunRaysTexture,
  makeStarTexture,
  makeRudrakshaTexture,
  makeNebulaTexture,
  makeSunTexture
} from "./planetTextures";

const MAX_PIXEL_RATIO = 2;

// The visual system: a glowing sun, nine grahas on tilted golden orbits, and
// constellations scattered on the outer shell. Distances and sizes are composed
// for readability — a true-to-scale solar system is a black frame with one dot.
//
// Sizes and distances follow the reference composition: the sun dominates the
// centre, the gas giants sit mid-frame, and the gemstones ride the outer orbits.
const PLANETS = [
  { name: "Mercury", texture: "mercury", radius: 0.138, distance: 1.62, speed: 0.40, tilt: 0.02 },
  { name: "Venus", texture: "venus", radius: 0.203, distance: 2.02, speed: 0.31, tilt: -0.03 },
  { name: "Earth", texture: "earth", radius: 0.235, distance: 2.46, speed: 0.25, tilt: 0.41 },
  { name: "Mars", texture: "mars", radius: 0.186, distance: 2.94, speed: 0.20, tilt: 0.44 },
  { name: "Jupiter", texture: "jupiter", radius: 0.486, distance: 3.72, speed: 0.14, tilt: 0.05 },
  { name: "Saturn", texture: "saturn", radius: 0.413, distance: 4.48, speed: 0.11, tilt: 0.47, ring: true },
  { name: "Uranus", texture: "uranus", radius: 0.283, distance: 5.18, speed: 0.085, tilt: 0.98 },
  { name: "Neptune", texture: "neptune", radius: 0.268, distance: 5.82, speed: 0.068, tilt: 0.49 },
  // The outer three are the brand's own note: cut gems riding among the planets.
  { name: "Emerald", texture: "emerald", radius: 0.227, distance: 6.42, speed: 0.055, tilt: 0.3, gem: true },
  { name: "Ruby", texture: "ruby", radius: 0.186, distance: 6.95, speed: 0.045, tilt: -0.4, gem: true },
  { name: "Amethyst", texture: "amethyst", radius: 0.194, distance: 7.45, speed: 0.038, tilt: 0.2, gem: true },
  // The brand sells rudraksha, so the bead rides among the grahas rather than
  // sitting off to one side as decoration.
  { name: "Rudraksha", texture: "rudraksha", radius: 0.255, distance: 5.55, speed: 0.074, tilt: 0.28, bead: true }
];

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
export const createScene = (canvas, { quality = QUALITY.HIGH, onHover } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isLow,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 400);
  // Far enough back that the outermost gemstone orbit (7.45) still clears the
  // frame edge at 16:9. Closer and the gems sit off-screen on a laptop.
  // Closer than before: at 19 the outermost orbit only filled half the frame,
  // while the reference spreads the rings nearly edge to edge.
  camera.position.set(0, 5.4, 15.5);
  camera.lookAt(0, 2.6, 0);

  // Pointer parallax state. targetX/targetY are the raw normalised position; x/y
  // are the smoothed values the camera actually uses.
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  // Hover: a raycast against the bodies so a graha reacts under the cursor. The
  // scene is decorative, so this is feedback only - nothing is clickable.
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(-2, -2);
  let hovered = null;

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

  // The whole system is tipped so the orbits read as ellipses, the way the eye
  // expects a sky chart to sit on the page.
  const system = new THREE.Group();
  system.rotation.x = THREE.MathUtils.degToRad(-66);
  scene.add(system);

  // Textures are built once and shared by the disposer below.
  const textures = [];
  const track = (texture) => {
    if (texture) textures.push(texture);
    return texture;
  };

  // Shared round-dot sprite: an untextured point renders as a square, which reads
  // as a broken pixel rather than a star. Used by the orbit pulses and the stars,
  // so it is built before either.
  const starTexture = track(makeStarTexture(THREE, { size: isLow ? 32 : 64 }));

  // Astrolabe rings are collected so dispose can release them and the loop can
  // spin them.
  const astrolabeRings = [];
  let astrolabe = null;


  // ---------------------------------------------------------------- the sun
  const sunTexture = track(makeSunTexture(THREE, { size: isLow ? 256 : 512, low: isLow }));
  const sunGeometry = new THREE.SphereGeometry(1.35, isLow ? 32 : 80, isLow ? 22 : 60);
  const sunMaterial = new THREE.MeshBasicMaterial({
    map: sunTexture || null,
    color: sunTexture ? 0xffffff : 0xffc23c
  });
  const sun = new THREE.Mesh(sunGeometry, sunMaterial);
  scene.add(sun);

  // The sun is the only light source, so the planets are lit from the centre out —
  // which is what makes them read as spheres rather than coloured discs.
  // decay 1.6 se roshni tezi se gir jaati thi aur planets kaale silhouette ban jaate
  // the. decay 1.0 + zyada intensity se unki surface dikhti hai.
  const sunLight = new THREE.PointLight(0xffd9a0, 9, 90, 1.0);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);
  // Fill light: bina iske sun ke saamne wale planets sirf kaale dots lagte hain.
  scene.add(new THREE.AmbientLight(0x8fb8d8, 1.6));

  // A soft key from the camera side so the near hemisphere is never black.
  const fill = new THREE.DirectionalLight(0xbfe4ff, 0.9);
  fill.position.set(4, 6, 12);
  scene.add(fill);

  // Corona: an inner hot glow and a wider, cooler halo.
  const glowTexture = track(makeGlowTexture(THREE, { size: 256 }));
  const coronaTexture = track(
    makeGlowTexture(THREE, {
      size: 256,
      stops: [
        [0, "rgba(255, 214, 130, 0.55)"],
        [0.4, "rgba(255, 170, 60, 0.22)"],
        [0.72, "rgba(226, 120, 20, 0.06)"],
        [1, "rgba(226, 120, 20, 0)"]
      ]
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
      blending: THREE.AdditiveBlending
    });
    // Astrolabe rings: thin brass circles around the sun, each tilted slightly
    // differently. They are the "calibrated instrument" note the reference frame
    // carries - without them the system is just planets.
    if (!isLow) {
      const astrolabeGroup = new THREE.Group();
      const ringSpecs = [
        { radius: 1.62, tube: 0.008, tilt: 0.5, speed: 0.05, opacity: 0.55 },
        { radius: 1.78, tube: 0.006, tilt: -0.35, speed: -0.035, opacity: 0.42 },
        { radius: 1.95, tube: 0.005, tilt: 0.9, speed: 0.026, opacity: 0.32 }
      ];

      for (let r = 0; r < ringSpecs.length; r += 1) {
        const spec = ringSpecs[r];
        const g = new THREE.TorusGeometry(spec.radius, spec.tube, 6, 96);
        const m = new THREE.MeshBasicMaterial({
          color: 0xe8c07a,
          transparent: true,
          opacity: spec.opacity,
          depthWrite: false
        });
        const ring = new THREE.Mesh(g, m);
        ring.rotation.x = Math.PI / 2 + spec.tilt;
        ring.userData.spin = spec.speed;
        astrolabeGroup.add(ring);
        astrolabeRings.push({ geometry: g, material: m, mesh: ring });
      }

      system.add(astrolabeGroup);
      astrolabe = astrolabeGroup;
    }

    glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(isLow ? 4.4 : 5.2);
    scene.add(glow);
  }

  // Visible spokes around the sun. A gradient alone reads as a soft blob; the
  // rays are what make the centre look like a light source.
  const raysTexture = track(makeSunRaysTexture(THREE, { size: isLow ? 256 : 512, low: isLow }));
  let rays = null;
  let raysMaterial = null;

  if (raysTexture) {
    raysMaterial = new THREE.SpriteMaterial({
      map: raysTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.55
    });
    rays = new THREE.Sprite(raysMaterial);
    rays.scale.setScalar(isLow ? 8.5 : 10.5);
    scene.add(rays);
  }

  if (coronaTexture) {
    coronaMaterial = new THREE.SpriteMaterial({
      map: coronaTexture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    corona = new THREE.Sprite(coronaMaterial);
    corona.scale.setScalar(isLow ? 9.5 : 12);
    scene.add(corona);
  }

  // ------------------------------------------------------------- the planets
  const ringTexture = track(makeRingTexture(THREE, { size: isLow ? 256 : 512, low: isLow }));


  const bodies = PLANETS.map((planet, i) => {
    const texture = track(makePlanetTexture(THREE, planet.texture, { size: isLow ? 128 : 512, low: isLow }));

    const geometry = new THREE.SphereGeometry(planet.radius, isLow ? 16 : 40, isLow ? 12 : 28);
    const material = new THREE.MeshStandardMaterial({
      map: texture || null,
      color: texture ? 0xffffff : PALETTE.ivory,
      roughness: planet.gem ? 0.15 : 0.85,
      metalness: planet.gem ? 0.55 : 0.05,
      // A gem needs to catch light on its facets; a rock should stay matte.
      flatShading: Boolean(planet.gem),
      emissive: planet.gem ? new THREE.Color(0x101820) : new THREE.Color(0x000000)
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.vedicName = planet.name;
    mesh.rotation.z = planet.tilt || 0;

    // PRD Phase C: Earth with a moon. It is the one detail that makes the scale
    // read as real — a planet with something going round it — so it is worth the
    // two extra meshes even on the low-power path.
    let moonPivot = null;
    if (planet.name === 'Earth') {
      const moonGeometry = new THREE.SphereGeometry(planet.radius * 0.27, isLow ? 10 : 20, isLow ? 8 : 16);
      const moonMaterial = new THREE.MeshStandardMaterial({
        color: 0xd8d8d8,
        roughness: 0.95,
        metalness: 0.02
      });
      const moon = new THREE.Mesh(moonGeometry, moonMaterial);
      moon.position.x = planet.radius * 2.6;

      moonPivot = new THREE.Object3D();
      moonPivot.add(moon);
      // A slight inclination so the moon does not trace the same line as the orbit.
      moonPivot.rotation.x = THREE.MathUtils.degToRad(5.1);
      mesh.add(moonPivot);
    }

    const pivot = new THREE.Object3D();
    // Pivot orbit ke tilt se match karta hai, warna planet ring se bahar nikal
    // jaata hai.
    pivot.rotation.x = THREE.MathUtils.degToRad((planet.distance * 1.7) % 9 - 4.5);
    mesh.position.x = planet.distance;
    pivot.add(mesh);
    system.add(pivot);

    // A golden ellipse per planet: the single strongest cue that this is a
    // system rather than floating dots.
    const orbitGeometry = new THREE.RingGeometry(
      planet.distance - 0.008,
      planet.distance + 0.008,
      isLow ? 72 : 180
    );
    const orbitMaterial = new THREE.MeshBasicMaterial({
      color: PALETTE.gold,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const orbit = new THREE.Mesh(orbitGeometry, orbitMaterial);
    // Har orbit ka apna halka tilt: bina iske saare planets ek hi plane me ek
    // seedhi line bana dete hain aur 3D depth gayab ho jaati hai.
    const orbitTilt = Math.PI / 2 + THREE.MathUtils.degToRad((planet.distance * 1.7) % 9 - 4.5);
    orbit.rotation.x = orbitTilt;
    system.add(orbit);

    // Pulses travelling along the ring. One Points object per orbit, rotated as a
    // whole - cheaper than animating each particle, and on a circle the two are
    // visually identical.
    let pulseGeometry = null;
    let pulseMaterial = null;
    let pulsePoints = null;
    if (!isLow && starTexture) {
      const pulses = 4;
      const positions = new Float32Array(pulses * 3);
      for (let p = 0; p < pulses; p += 1) {
        const a = (p / pulses) * Math.PI * 2;
        positions[p * 3] = Math.cos(a) * planet.distance;
        positions[p * 3 + 1] = 0;
        positions[p * 3 + 2] = Math.sin(a) * planet.distance;
      }

      pulseGeometry = new THREE.BufferGeometry();
      pulseGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

      pulseMaterial = new THREE.PointsMaterial({
        size: 0.11,
        map: starTexture,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: new THREE.Color(0xffd980),
        opacity: 0.85,
        alphaTest: 0.02
      });

      pulsePoints = new THREE.Points(pulseGeometry, pulseMaterial);
      pulsePoints.rotation.x = orbitTilt;
      system.add(pulsePoints);
    }

    let ringGeometry = null;
    let ringMaterial = null;
    if (planet.ring) {
      // Saturn's rings sit just off the equator, wide enough to read at a glance.
      ringGeometry = new THREE.RingGeometry(planet.radius * 1.35, planet.radius * 2.35, isLow ? 48 : 128);
      ringMaterial = new THREE.MeshStandardMaterial({
        map: ringTexture || null,
        color: ringTexture ? 0xffffff : 0xd9c48a,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        roughness: 0.9,
        metalness: 0
      });
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = Math.PI / 2.1;
      ring.rotation.y = 0.12;
      mesh.add(ring);
    }

    return {
      pivot,
      mesh,
      geometry,
      material,
      // Null for every planet except Earth; the render loop checks before using it.
      moonPivot,
      orbitGeometry,
      orbitMaterial,
      ringGeometry,
      ringMaterial,
      speed: planet.speed,
      pulsePoints,
      pulseGeometry,
      pulseMaterial,
      // Har planet ka apna starting angle. Bina iske saare 0 se shuru hote hain aur
      // screenshot ke waqt ek hi taraf cluster dikhte hain.
      phase: (i * 2.399) % (Math.PI * 2)
    };
  });

  // -------------------------------------------------------------- star field

  const starBudget = isLow ? 700 : 3000;
  const starPositions = new Float32Array(starBudget * 3);
  const starColors = new Float32Array(starBudget * 3);
  const starColor = new THREE.Color();

  for (let i = 0; i < starBudget; i += 1) {
    const t = (i + 0.5) / starBudget;
    const phi = Math.acos(1 - 2 * t);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 18 + ((i % 17) / 17) * 34;

    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[i * 3 + 1] = Math.cos(phi) * radius * 0.7;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;

    // Mostly cool white, a few warm — a uniform field looks like static.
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
    size: isLow ? 0.11 : 0.07,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true,
    depthWrite: false,
    vertexColors: true,
    map: starTexture || null,
    alphaTest: 0.02
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  // ------------------------------------------------------------------ nebula
  // Two wide, faint clouds behind the system. They are the difference between
  // "black background" and "deep space".
  // Layered colour clouds: a single-colour glow reads as a smudge, several
  // offset tints read as a nebula.
  const nebulaTexture = track(makeNebulaTexture(THREE, { size: isLow ? 256 : 512 }));

  const nebulaMaterial = nebulaTexture
    ? new THREE.SpriteMaterial({
        map: nebulaTexture,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.85
      })
    : null;

  const nebulae = [];
  if (nebulaMaterial) {
    const placements = isLow
      ? [[-22, 6, -34, 46]]
      : [
          [-26, 8, -38, 52],
          [24, -6, -42, 58]
        ];

    for (const [x, y, z, scale] of placements) {
      const sprite = new THREE.Sprite(nebulaMaterial);
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(scale);
      scene.add(sprite);
      nebulae.push(sprite);
    }
  }

  // ------------------------------------------------------------ constellations
  // Gold line clusters on the outer shell with a star at every vertex. They are
  // the cheapest way to make the sky feel charted rather than empty.
  const constellationCount = isLow ? 4 : 8;
  const segmentsPerCluster = 5;
  const constellationPositions = new Float32Array(constellationCount * segmentsPerCluster * 6);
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
  constellationGeometry.setAttribute("position", new THREE.BufferAttribute(constellationPositions, 3));
  const constellationMaterial = new THREE.LineBasicMaterial({
    color: PALETTE.gold,
    transparent: true,
    opacity: 0.42
  });
  const constellations = new THREE.LineSegments(constellationGeometry, constellationMaterial);
  scene.add(constellations);

  // A star at each vertex, brighter than the background field.
  const constellationStarGeometry = new THREE.BufferGeometry();
  constellationStarGeometry.setAttribute("position", new THREE.BufferAttribute(constellationVertices, 3));
  const constellationStarMaterial = new THREE.PointsMaterial({
    color: 0xfff3cf,
    size: isLow ? 0.16 : 0.12,
    transparent: true,
    opacity: 0.95,
    sizeAttenuation: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    map: starTexture || null,
    alphaTest: 0.02
  });
  const constellationStars = new THREE.Points(constellationStarGeometry, constellationStarMaterial);
  scene.add(constellationStars);

  let frameId = null;
  let running = false;

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    sun.rotation.y = t * 0.045;
    // A slow breath in the glow keeps the sun feeling alive without pulsing.
    if (glow) glow.scale.setScalar((isLow ? 4.4 : 5.2) * (1 + Math.sin(t * 0.6) * 0.03));
    if (rays) rays.material.rotation = t * 0.02;
    if (corona) corona.scale.setScalar((isLow ? 9.5 : 12) * (1 + Math.sin(t * 0.35) * 0.02));

    stars.rotation.y = t * 0.005;
    constellations.rotation.y = t * 0.003;
    constellationStars.rotation.y = t * 0.003;

    // Astrolabe rings turn against each other, the way a real instrument's dials
    // counter-rotate.
    if (astrolabe) {
      for (let r = 0; r < astrolabe.children.length; r += 1) {
        const ring = astrolabe.children[r];
        ring.rotation.z = t * (ring.userData.spin || 0);
      }
    }

    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i];
      body.pivot.rotation.y = t * body.speed + body.phase;
      body.mesh.rotation.y = t * 0.35;
      if (body.pulsePoints) body.pulsePoints.rotation.y = -t * body.speed * 1.8;
      // The moon goes round roughly twelve times per Earth year, which is close
      // enough to real to read as a moon rather than a decoration.
      if (body.moonPivot) body.moonPivot.rotation.y = t * 1.1;
    }

    // Hover: cast once per frame against the body meshes and ease the hovered one
    // up. Easing rather than snapping keeps it from feeling like a jump-cut.
    if (!isLow) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hit = raycaster.intersectObjects(bodies.map((b) => b.mesh), false)[0];
      const next = hit ? hit.object : null;

      if (next !== hovered) {
        if (hovered) hovered.userData.hoverTarget = 1;
        hovered = next;
        if (hovered) hovered.userData.hoverTarget = 1.16;

        // Report the change outward so the overlay can draw a name tag. The scene
        // does not touch the DOM itself - it has no idea a page is around it.
        if (typeof onHover === "function") {
          onHover(hovered ? hovered.userData.vedicName || hovered.name || null : null);
        }
      }



      for (let i = 0; i < bodies.length; i += 1) {
        const mesh = bodies[i].mesh;
        const target = mesh.userData.hoverTarget || 1;
        const current = mesh.scale.x;
        if (Math.abs(current - target) > 0.001) {
          const eased = current + (target - current) * 0.16;
          mesh.scale.setScalar(eased);
        }
      }
    }

    // A very slow camera drift keeps the frame alive without motion sickness, and
    // the pointer adds a small offset on top so the scene reads as a real space
    // rather than a picture. The offset is smoothed, not applied raw - raw pointer
    // deltas feel twitchy.
    pointer.x += (pointer.targetX - pointer.x) * 0.045;
    pointer.y += (pointer.targetY - pointer.y) * 0.045;

    camera.position.x = Math.sin(t * 0.05) * 1.2 + pointer.x * 1.9;
    camera.position.y = 5.4 + Math.sin(t * 0.04) * 0.4 + pointer.y * 0.9;
    camera.lookAt(0, 2.6, 0);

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


    // Listeners are on window, so they outlive the canvas unless removed here.
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerleave", onPointerLeave);

    const geometries = [
      sunGeometry,
      starGeometry,
      constellationGeometry,
      constellationStarGeometry,
      ...bodies.map((body) => body.geometry),
      ...bodies.map((body) => body.orbitGeometry),
      ...bodies.map((body) => body.ringGeometry),
      ...bodies.map((body) => body.pulseGeometry),
      ...astrolabeRings.map((r) => r.geometry)
    ];
    geometries.forEach((geometry) => geometry && geometry.dispose());

    const materials = [
      sunMaterial,
      starMaterial,
      constellationMaterial,
      constellationStarMaterial,
      nebulaMaterial,
      ...bodies.map((body) => body.material),
      ...bodies.map((body) => body.orbitMaterial),
      ...bodies.map((body) => body.ringMaterial),
      ...bodies.map((body) => body.pulseMaterial),
      ...astrolabeRings.map((r) => r.material)
    ];
    materials.forEach((material) => material && material.dispose());

    textures.forEach((texture) => texture.dispose());

    if (raysMaterial) raysMaterial.dispose();
    if (glowMaterial) glowMaterial.dispose();
    if (coronaMaterial) coronaMaterial.dispose();

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};

export const PLANET_NAMES = PLANETS.map((planet) => planet.name);
