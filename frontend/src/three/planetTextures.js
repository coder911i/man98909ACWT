/**
 * Procedural planet textures.
 *
 * Everything is painted into a 2D canvas at setup, once, so the page ships no image
 * assets and the look does not depend on a CDN. A seeded generator is used instead
 * of Math.random so the same planet looks the same on every load — a sun that
 * reshuffles its flames on each visit reads as noise, not as a sun.
 */

/** Small deterministic PRNG (mulberry32). */
const makeRandom = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const createCanvas = (size) => {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  return ctx ? { canvas, ctx } : null;
};

/**
 * The sun: a hot core with turbulent convection cells and darker granulation,
 * painted additively so it still reads as a light source rather than a ball.
 */
export const makeSunTexture = (THREE, { size = 512, low = false } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const random = makeRandom(0x5eed);

  // Base: hot white core falling to deep orange at the limb. The reference sun
  // reads as a light source, so the centre has to be nearly white.
  const base = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  base.addColorStop(0, "#FFFFFF");
  base.addColorStop(0.22, "#FFF3C4");
  base.addColorStop(0.5, "#FFC94D");
  base.addColorStop(0.78, "#F08A18");
  base.addColorStop(1, "#C2520A");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Granulation: small bright cells packed across the surface, wrapped at the seam.
  const cells = low ? 220 : 620;
  for (let i = 0; i < cells; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const r = (0.008 + random() * 0.032) * size;

    for (const dx of [-size, 0, size]) {
      const gradient = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      gradient.addColorStop(0, `rgba(255, 253, 235, ${0.35 + random() * 0.45})`);
      gradient.addColorStop(0.5, `rgba(255, 214, 110, ${0.18 + random() * 0.22})`);
      gradient.addColorStop(1, "rgba(240, 138, 24, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x + dx, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Darker lanes between the cells - this is what makes it look like plasma
  // rather than an orange ball.
  const lanes = low ? 70 : 200;
  for (let i = 0; i < lanes; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const r = (0.01 + random() * 0.045) * size;
    ctx.fillStyle = `rgba(196, 92, 12, ${0.06 + random() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunspots: a few dark cores with a penumbra.
  const spots = low ? 6 : 16;
  for (let i = 0; i < spots; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const r = (0.008 + random() * 0.02) * size;

    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, "rgba(120, 44, 4, 0.55)");
    g.addColorStop(0.45, "rgba(168, 70, 8, 0.28)");
    g.addColorStop(1, "rgba(200, 110, 20, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
};

/** Horizontal cloud bands, optionally with a storm spot (Jupiter, Saturn). */
const paintBands = (ctx, size, random, stops, spot) => {
  const bandCount = 22;
  let y = 0;
  for (let i = 0; i < bandCount; i += 1) {
    const height = (size / bandCount) * (0.6 + random() * 0.9);
    const stop = stops[Math.floor(random() * stops.length)];
    ctx.fillStyle = stop;
    ctx.fillRect(0, y, size, height + 1);
    y += height;
    if (y > size) break;
  }

  // Soften the band edges so they read as clouds rather than stripes.
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < (spot ? 160 : 120); i += 1) {
    const x = random() * size;
    const yy = random() * size;
    const w = size * (0.05 + random() * 0.22);
    const h = size * (0.004 + random() * 0.02);
    ctx.fillStyle = random() > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(90,60,30,0.30)";
    ctx.beginPath();
    ctx.ellipse(x, yy, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (spot) {
    const cx = size * 0.62;
    const cy = size * 0.58;
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.12);
    gradient.addColorStop(0, "rgba(186, 92, 52, 0.95)");
    gradient.addColorStop(0.6, "rgba(168, 82, 46, 0.55)");
    gradient.addColorStop(1, "rgba(168, 82, 46, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(cx, cy, size * 0.13, size * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** Rocky surfaces: a base wash plus speckled craters or patches. */
const paintRocky = (ctx, size, random, baseColor, patchColors, patchCount) => {
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < patchCount; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const r = size * (0.01 + random() * 0.07);
    ctx.fillStyle = patchColors[Math.floor(random() * patchColors.length)];
    ctx.globalAlpha = 0.25 + random() * 0.45;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Craters: a dark rim with a lighter interior catches the light.
  for (let i = 0; i < patchCount / 3; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const r = size * (0.006 + random() * 0.02);

    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
};

/** Earth-like: ocean with green landmasses and polar caps. */
const paintTerrestrial = (ctx, size, random) => {
  const ocean = ctx.createLinearGradient(0, 0, 0, size);
  ocean.addColorStop(0, "#1b4f8f");
  ocean.addColorStop(0.5, "#2f7fd0");
  ocean.addColorStop(1, "#1b4f8f");
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, size, size);

  // Continents: overlapping blobs, wrapped at the seam.
  for (let i = 0; i < 14; i += 1) {
    const cx = random() * size;
    const cy = size * (0.15 + random() * 0.7);
    const blobs = 6 + Math.floor(random() * 8);

    for (let b = 0; b < blobs; b += 1) {
      const x = cx + (random() - 0.5) * size * 0.22;
      const y = cy + (random() - 0.5) * size * 0.18;
      const r = size * (0.02 + random() * 0.05);

      for (const dx of [-size, 0, size]) {
        ctx.fillStyle = random() > 0.65 ? "#7a8f45" : "#3f7a3a";
        ctx.beginPath();
        ctx.arc(x + dx, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Polar caps.
  const north = ctx.createLinearGradient(0, 0, 0, size * 0.16);
  north.addColorStop(0, "rgba(240,248,255,0.95)");
  north.addColorStop(1, "rgba(240,248,255,0)");
  ctx.fillStyle = north;
  ctx.fillRect(0, 0, size, size * 0.16);

  const south = ctx.createLinearGradient(0, size, 0, size * 0.86);
  south.addColorStop(0, "rgba(240,248,255,0.95)");
  south.addColorStop(1, "rgba(240,248,255,0)");
  ctx.fillStyle = south;
  ctx.fillRect(0, size * 0.86, size, size * 0.14);

  // Cloud swirls.
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 70; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const w = size * (0.04 + random() * 0.16);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.ellipse(x, y, w, size * 0.012, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** Faceted gemstone: flat triangles, the brand's own note among the planets. */
const paintGem = (ctx, size, random, colorA, colorB, colorC) => {
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, size, size);

  const facets = 90;
  for (let i = 0; i < facets; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const r = size * (0.04 + random() * 0.12);
    const a = random() * Math.PI * 2;

    ctx.fillStyle = [colorA, colorB, colorC][Math.floor(random() * 3)];
    ctx.globalAlpha = 0.35 + random() * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.lineTo(x + Math.cos(a + 2.1) * r, y + Math.sin(a + 2.1) * r);
    ctx.closePath();
    ctx.fill();
  }

  ctx.globalAlpha = 1;
};

/**
 * Paint one planet. `kind` picks the recipe; each has its own palette so the nine
 * bodies are distinguishable at a glance.
 */
export const makePlanetTexture = (THREE, kind, { size = 512, low = false } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const random = makeRandom(kind.length * 7919 + 13);

  switch (kind) {
    case "mercury":
      paintRocky(ctx, size, random, "#8d8378", ["#6b625a", "#a89c8f", "#5a5148"], low ? 60 : 150);
      break;
    case "venus":
      paintBands(ctx, size, random, ["#e6c88a", "#d9b877", "#f0dba8", "#c9a464"], false);
      break;
    case "earth":
      paintTerrestrial(ctx, size, random);
      break;
    case "mars":
      paintRocky(ctx, size, random, "#b5603a", ["#8f4526", "#cf7b52", "#7a3a1e"], low ? 70 : 180);
      break;
    case "jupiter":
      paintBands(ctx, size, random, ["#d8c4a0", "#b8935f", "#e8dcc0", "#9a7444", "#c9a06a"], true);
      break;
    case "saturn":
      paintBands(ctx, size, random, ["#e8d9b0", "#d6c295", "#f2e8cd", "#c0a878"], false);
      break;
    case "uranus":
      paintBands(ctx, size, random, ["#8fd3dd", "#a8e2ea", "#6fb7c4", "#bfeef4"], false);
      break;
    case "neptune":
      paintBands(ctx, size, random, ["#2f4f8f", "#3b5fa8", "#4a72c0", "#27406e"], false);
      break;
    case "emerald":
      paintGem(ctx, size, random, "#0f6b45", "#3f9b6b", "#8fd9b0");
      break;
    case "ruby":
      paintGem(ctx, size, random, "#7a0f24", "#c92f4a", "#f08fa0");
      break;
    case "amethyst":
      paintGem(ctx, size, random, "#4a2a7a", "#7a4fb0", "#b894e0");
      break;
    default:
      paintRocky(ctx, size, random, "#9a8f86", ["#6b625a", "#a89c8f"], 90);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
};

/** Saturn's rings: radial bands with gaps, so the ring is not a flat disc. */
export const makeRingTexture = (THREE, { size = 512, low = false } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const random = makeRandom(0x51a3);

  ctx.clearRect(0, 0, size, size);

  // The ring texture is sampled by radius, so it is painted as concentric bands
  // across the middle row and stretched vertically by the geometry's UVs.
  const bands = low ? 40 : 120;
  for (let i = 0; i < bands; i += 1) {
    const t = i / bands;
    const x = t * size;
    const width = size / bands + 1;

    // Two clear gaps, the way Saturn actually reads.
    const inGap = (t > 0.42 && t < 0.47) || (t > 0.72 && t < 0.76);
    const alpha = inGap ? 0.05 : 0.25 + random() * 0.55;
    const shade = 200 + Math.floor(random() * 55);

    ctx.fillStyle = `rgba(${shade}, ${Math.floor(shade * 0.92)}, ${Math.floor(shade * 0.74)}, ${alpha})`;
    ctx.fillRect(x, 0, width, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};


/**
 * Radiating sun rays for the corona sprite.
 *
 * A plain radial gradient reads as a soft blob. Real suns in the reference have
 * visible spokes, and they are what makes the centre feel like a light source
 * rather than a bright circle.
 */
export const makeSunRaysTexture = (THREE, { size = 512, rays = 64, low = false } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const random = makeRandom(0x5a17);
  const centre = size / 2;

  ctx.translate(centre, centre);

  const count = low ? Math.floor(rays / 2) : rays;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + random() * 0.08;
    const length = centre * (0.55 + random() * 0.45);
    const width = 0.012 + random() * 0.035;

    const gradient = ctx.createLinearGradient(0, 0, Math.cos(angle) * length, Math.sin(angle) * length);
    gradient.addColorStop(0, "rgba(255, 248, 210, 0.85)");
    gradient.addColorStop(0.35, "rgba(255, 205, 90, 0.38)");
    gradient.addColorStop(1, "rgba(232, 150, 30, 0)");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle - width) * length, Math.sin(angle - width) * length);
    ctx.lineTo(Math.cos(angle + width) * length, Math.sin(angle + width) * length);
    ctx.closePath();
    ctx.fill();
  }

  // Hot core over the spokes, so the centre is not hollow.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const core = ctx.createRadialGradient(centre, centre, 0, centre, centre, centre * 0.42);
  core.addColorStop(0, "rgba(255, 253, 240, 1)");
  core.addColorStop(0.45, "rgba(255, 226, 140, 0.75)");
  core.addColorStop(1, "rgba(255, 190, 70, 0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/**
 * Rudraksha bead surface.
 *
 * A rudraksha is not a smooth sphere: it is a dried seed with deep grooves running
 * pole to pole. Drawing the grooves as vertical channels with rough woody grain
 * between them is what makes it read as a bead rather than a brown ball.
 */
export const makeRudrakshaTexture = (THREE, { size = 512, low = false } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const random = makeRandom(0x7a3d);

  const base = ctx.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, "#3B2414");
  base.addColorStop(0.5, "#6B4423");
  base.addColorStop(1, "#3B2414");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // The mukhi grooves: vertical channels, unevenly spaced.
  const grooves = 5;
  for (let g = 0; g < grooves; g += 1) {
    const x = ((g + 0.5) / grooves) * size + (random() - 0.5) * (size * 0.03);
    const w = size * (0.035 + random() * 0.02);

    const groove = ctx.createLinearGradient(x - w, 0, x + w, 0);
    groove.addColorStop(0, "rgba(20, 12, 6, 0)");
    groove.addColorStop(0.5, "rgba(20, 12, 6, 0.85)");
    groove.addColorStop(1, "rgba(20, 12, 6, 0)");
    ctx.fillStyle = groove;
    ctx.fillRect(x - w, 0, w * 2, size);
  }

  // Grain: fine speckle so the surface is not flat.
  const grain = low ? 900 : 2600;
  for (let i = 0; i < grain; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const r = 0.6 + random() * 2.2;
    ctx.fillStyle = random() > 0.45
      ? `rgba(28, 16, 8, ${0.12 + random() * 0.25})`
      : `rgba(150, 108, 62, ${0.08 + random() * 0.18})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/**
 * A soft nebula wash for the backdrop.
 *
 * Real nebulae are not one-colour blobs: layered clouds of cold blue and warm
 * violet sit next to each other. Several offset radial gradients at low alpha give
 * that without a single expensive read.
 */
export const makeNebulaTexture = (THREE, { size = 512 } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const random = makeRandom(0x9eb1);

  const tints = [
    "rgba(58, 92, 190, 0.30)",
    "rgba(120, 84, 180, 0.24)",
    "rgba(40, 140, 170, 0.22)",
    "rgba(90, 70, 160, 0.20)"
  ];

  // Keep the clouds inside the middle of the canvas: a sprite has a square edge,
  // and paint that reaches the border draws a visible seam across the sky.
  const margin = size * 0.26;
  for (let i = 0; i < 26; i += 1) {
    const x = margin + random() * (size - margin * 2);
    const y = margin + random() * (size - margin * 2);
    const r = size * (0.08 + random() * 0.16);

    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, tints[i % tints.length]);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radial vignette so the sprite has no edge at all.
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(size / 2, size / 2, size * 0.10, size / 2, size / 2, size * 0.5);
  mask.addColorStop(0, "rgba(0, 0, 0, 1)");
  mask.addColorStop(0.62, "rgba(0, 0, 0, 0.55)");
  mask.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "source-over";

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};


/**
 * A round dot for point clouds.
 *
 * PointsMaterial renders an untextured point as a square, which reads as a broken
 * pixel rather than a star. A tiny radial sprite fixes that.
 */
export const makeStarTexture = (THREE, { size = 64 } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const c = size / 2;

  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.85)");
  g.addColorStop(0.7, "rgba(255,255,255,0.25)");
  g.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** A soft radial glow sprite, used for the corona and the nebula. */
export const makeGlowTexture = (THREE, { size = 256, stops } = {}) => {
  const made = createCanvas(size);
  if (!made) return null;

  const { canvas, ctx } = made;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);

  const defaultStops = [
    [0, "rgba(255, 246, 200, 1)"],
    [0.22, "rgba(255, 205, 90, 0.85)"],
    [0.5, "rgba(240, 160, 40, 0.35)"],
    [0.78, "rgba(226, 148, 26, 0.08)"],
    [1, "rgba(226, 148, 26, 0)"]
  ];

  for (const [offset, color] of stops || defaultStops) {
    gradient.addColorStop(offset, color);
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};
