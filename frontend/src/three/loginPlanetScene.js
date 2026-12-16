import * as THREE from "three";
import { QUALITY } from "./capabilities";
import { PALETTE } from "./palette";

/**
 * A slow, realistic-looking celestial body behind the login page.
 *
 * Everything is generated procedurally on the fly — a fractal-noise surface
 * map, a bump map for relief, a glossy ocean roughness map and an ivory cloud
 * shell — so the scene ships with no image assets and stays a single lazy
 * chunk that three.js only downloads when the page actually mounts it.
 *
 * The palette is locked to the brand tokens (navy · aqua · gold · ivory);
 * `PALETTE` mirrors them so the canvas cannot drift from the CSS.
 *
 * Contract (see useThreeScene): returns { start, stop, resize, dispose }.
 */

const MAX_PIXEL_RATIO = 2;

const { navyDeep, navy, aqua, aquaLight, gold, goldLight, ivory } = PALETTE;

// Land reads brown when every non-ocean pixel leans on the gold stop. Real
// terrain has two greens and a dry band before it reaches snow, so the ramp here
// has five stops inside the same palette: shelf -> forest -> plain -> arid -> peak.
const COL = {
  oceanDeep: new THREE.Color(navyDeep),
  oceanMid: new THREE.Color(navy),
  oceanShallow: new THREE.Color(aqua),
  shelf: new THREE.Color(aquaLight),
  forest: new THREE.Color(aqua).lerp(new THREE.Color(navyDeep), 0.45),
  plain: new THREE.Color(goldLight).lerp(new THREE.Color(aquaLight), 0.35),
  highland: new THREE.Color(gold),
  peak: new THREE.Color(ivory),
  cloud: new THREE.Color(ivory),
};

const SEA_LEVEL = 0.5;

/* ------------------------------------------------------------------ noise -- */

// Integer hash → [0,1). Cheap, deterministic, no allocation.
const hash2 = (x, y) => {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
};

// Value noise that tiles horizontally: the lattice wraps on `period`, so the
// texture meets itself at the seam when mapped around the sphere.
const valueNoise = (x, y, period) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const wrap = (n) => ((n % period) + period) % period;
  const x0 = wrap(xi);
  const x1 = wrap(xi + 1);

  const a = hash2(x0, yi);
  const b = hash2(x1, yi);
  const c = hash2(x0, yi + 1);
  const d = hash2(x1, yi + 1);

  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
};

// Fractal Brownian motion over the tiling value noise. `period` doubles each
// octave so every layer keeps the horizontal wrap.
const fbm = (u, v, octaves, period) => {
  let amp = 1;
  let sum = 0;
  let norm = 0;
  let p = period;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * valueNoise(u * p, v * p, p);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
};

const smoothstep = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const lerpColor = (out, a, b, t) => {
  out.copy(a).lerp(b, t);
  return out;
};

/* --------------------------------------------------------------- textures -- */

const clamp255 = (value) => (value < 0 ? 0 : value > 255 ? 255 : value);

const makePlanetTextures = (width, height, { octaves, period }) => {
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = width;
  colorCanvas.height = height;
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = width;
  roughCanvas.height = height;

  const colorCtx = colorCanvas.getContext("2d");
  const roughCtx = roughCanvas.getContext("2d");
  const colorData = colorCtx.createImageData(width, height);
  const roughData = roughCtx.createImageData(width, height);
  const cp = colorData.data;
  const rp = roughData.data;

  const scratch = new THREE.Color();

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    // Polar falloff drives ice caps — 0 at the equator, 1 at the poles.
    const lat = Math.abs(v - 0.5) * 2;

    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const n = fbm(u, v, octaves, period);
      const idx = (y * width + x) * 4;

      let roughness;
      if (n < SEA_LEVEL) {
        // Ocean: shallow aqua in the inlets, deep navy in the trenches. Water
        // is glossy, so its roughness stays low.
        const depth = smoothstep(SEA_LEVEL, 0.16, n);
        if (depth < 0.5) {
          lerpColor(scratch, COL.oceanShallow, COL.oceanMid, depth / 0.5);
        } else {
          lerpColor(scratch, COL.oceanMid, COL.oceanDeep, (depth - 0.5) / 0.5);
        }
        roughness = 40 + depth * 40;
      } else {
        // Land: coast shelf -> forest -> plain -> arid highland -> ivory peaks.
        // Five stops instead of two is what stops the whole hemisphere reading as
        // one brown mass.
        const t = smoothstep(SEA_LEVEL, 1, n);
        if (t < 0.22) {
          lerpColor(scratch, COL.shelf, COL.forest, t / 0.22);
        } else if (t < 0.48) {
          lerpColor(scratch, COL.forest, COL.plain, (t - 0.22) / 0.26);
        } else if (t < 0.74) {
          lerpColor(scratch, COL.plain, COL.highland, (t - 0.48) / 0.26);
        } else {
          lerpColor(scratch, COL.highland, COL.peak, (t - 0.74) / 0.26);
        }
        roughness = 150 + smoothstep(SEA_LEVEL, 1, n) * 105;
      }

      // Ice caps: blend the band near each pole toward ivory.
      const ice = smoothstep(0.72, 0.96, lat);
      if (ice > 0) {
        scratch.lerp(COL.peak, ice * 0.9);
        roughness = roughness + (200 - roughness) * ice;
      }

      cp[idx] = scratch.r * 255;
      cp[idx + 1] = scratch.g * 255;
      cp[idx + 2] = scratch.b * 255;
      cp[idx + 3] = 255;

      const relief = 255 - clamp255(n * 255);
      rp[idx] = relief;
      rp[idx + 1] = relief;
      rp[idx + 2] = relief;
      rp[idx + 3] = 255;
    }
  }

  colorCtx.putImageData(colorData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  // A colour texture doubles as a usable bump map; reuse the colour canvas for
  // gentle relief so we build one less image.
  const bumpMap = colorMap;

  return { colorMap, roughnessMap, bumpMap };
};

const makeCloudTexture = (width, height, { octaves, period }) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const data = ctx.createImageData(width, height);
  const px = data.data;

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    const lat = Math.abs(v - 0.5) * 2;
    // Thin the clouds toward the poles so they read as weather, not a shell.
    const band = 1 - smoothstep(0.7, 1, lat);
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const n = fbm(u + 11.3, v + 7.1, octaves, period);
      const cover = smoothstep(0.52, 0.8, n) * band;
      const idx = (y * width + x) * 4;
      px[idx] = COL.cloud.r * 255;
      px[idx + 1] = COL.cloud.g * 255;
      px[idx + 2] = COL.cloud.b * 255;
      px[idx + 3] = cover * 255;
    }
  }

  ctx.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/* ------------------------------------------------------------------- scene -- */

export const createScene = (canvas, { quality = QUALITY.HIGH } = {}) => {
  const isLow = quality === QUALITY.LOW;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isLow,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  if (renderer.outputColorSpace !== undefined) renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 4.6);

  // One group carries the planet, its tilt and its slow drift. Individual
  // meshes only spin on their own axis, keeping per-frame matrix work minimal.
  const planetGroup = new THREE.Group();
  const tilt = 0.41; // ~23.5°, the familiar axial tilt
  planetGroup.rotation.z = tilt;
  scene.add(planetGroup);

  // --- surface ------------------------------------------------------------
  // 2048x1024 at high quality: at 1024 the coastline turned to mush once the
  // sphere filled the frame.
  const texWidth = isLow ? 512 : 2048;
  const texHeight = isLow ? 256 : 1024;
  const { colorMap, roughnessMap } = makePlanetTextures(texWidth, texHeight, {
    octaves: isLow ? 4 : 6,
    period: isLow ? 6 : 8,
  });

  const planetGeometry = new THREE.SphereGeometry(1, isLow ? 48 : 96, isLow ? 32 : 64);
  const planetMaterial = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap: colorMap,
    bumpScale: 0.015,
    roughnessMap,
    roughness: 0.95,
    metalness: 0.05,
  });
  const planet = new THREE.Mesh(planetGeometry, planetMaterial);
  planetGroup.add(planet);

  // --- cloud shell --------------------------------------------------------
  let cloudGeometry = null;
  let cloudMaterial = null;
  let cloudMap = null;
  let clouds = null;

  if (!isLow) {
    // Sharper clouds: at 1024x512 and 5 octaves the cloud layer read as brown
    // smudges over the continents instead of weather.
    cloudMap = makeCloudTexture(2048, 1024, { octaves: 7, period: 11 });
    cloudGeometry = new THREE.SphereGeometry(1.012, 96, 64);
    cloudMaterial = new THREE.MeshStandardMaterial({
      map: cloudMap,
      transparent: true,
      opacity: 0.4,
      roughness: 1,
      metalness: 0,
      depthWrite: false,
    });
    clouds = new THREE.Mesh(cloudGeometry, cloudMaterial);
    planetGroup.add(clouds);
  }

  // --- atmosphere: an additive fresnel rim just outside the surface --------
  const atmosphereGeometry = new THREE.SphereGeometry(1.14, 64, 48);
  const atmosphereMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: new THREE.Color(aquaLight) },
      uOuter: { value: new THREE.Color(gold) },
      uPower: { value: 3.2 },
      uStrength: { value: 1.05 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uInner;
      uniform vec3 uOuter;
      uniform float uPower;
      uniform float uStrength;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        // Fresnel: bright where the surface turns away from the camera.
        float fresnel = pow(1.0 - abs(dot(vNormal, vView)), uPower);
        // Tint the rim from aqua (near the limb) out to gold.
        vec3 color = mix(uInner, uOuter, clamp(fresnel, 0.0, 1.0));
        gl_FragColor = vec4(color, fresnel * uStrength);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
  planetGroup.add(atmosphere);

  // --- starfield ----------------------------------------------------------
  const starCount = isLow ? 260 : 720;
  const starPositions = new Float32Array(starCount * 3);
  const starMaterial = new THREE.PointsMaterial({
    color: ivory,
    size: isLow ? 0.03 : 0.022,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
  });
  for (let i = 0; i < starCount; i += 1) {
    // Deterministic spherical shell from the same hash, so the sky is stable
    // between reloads and never re-randomises mid-session.
    const t = (i + 0.5) / starCount;
    const phi = Math.acos(1 - 2 * t);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 18 + hash2(i, 3) * 12;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[i * 3 + 1] = Math.cos(phi) * radius * 0.6;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  // --- light: a warm gold sun plus an aqua/navy fill for the night side ----
  // Strong key, restrained fill. The fill was high enough that the terminator
  // disappeared and the sphere looked like a flat disc with a texture on it.
  const sun = new THREE.DirectionalLight(goldLight, 3.4);
  sun.position.set(-2.4, 1.6, 2.8);
  scene.add(sun);

  const hemi = new THREE.HemisphereLight(aquaLight, navyDeep, 0.28);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(navy, 0.14);
  scene.add(ambient);

  /* ---------------------------------------------------------------- loop -- */

  let frameId = null;
  let running = false;
  let baseY = 0; // vertical framing, chosen per aspect ratio in resize()

  const renderFrame = (elapsedMs) => {
    const t = elapsedMs * 0.001;

    planet.rotation.y = t * 0.06; // one slow turn per ~1.7 minutes
    if (clouds) clouds.rotation.y = t * 0.082; // clouds drift a touch faster
    atmosphere.rotation.y = t * 0.02;
    stars.rotation.y = t * 0.008;
    // A gentle bob keeps it alive without ever looking like a spinning toy.
    planetGroup.position.y = baseY + Math.sin(t * 0.35) * 0.03;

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
    const aspect = width / height;
    camera.aspect = aspect;

    if (aspect < 1) {
      // Portrait (the common case): lift the planet and pull back so the glass
      // form sits over clean sky, not over the body itself.
      baseY = 0.62;
      planetGroup.position.x = 0;
      camera.position.z = 5.1;
    } else if (aspect < 1.7) {
      baseY = 0.28;
      planetGroup.position.x = -0.55;
      camera.position.z = 4.7;
    } else {
      baseY = 0.2;
      planetGroup.position.x = -1.15;
      camera.position.z = 4.6;
    }

    planetGroup.position.y = baseY;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderFrame(0);
  };

  const dispose = () => {
    stop();

    [planetGeometry, cloudGeometry, atmosphereGeometry, starGeometry]
      .filter(Boolean)
      .forEach((geometry) => geometry.dispose());

    [planetMaterial, cloudMaterial, atmosphereMaterial, starMaterial]
      .filter(Boolean)
      .forEach((material) => material.dispose());

    [colorMap, roughnessMap, cloudMap].filter(Boolean).forEach((texture) => texture.dispose());

    scene.clear();
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  };

  return { start, stop, resize, dispose };
};
