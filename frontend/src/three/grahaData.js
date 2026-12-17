/**
 * Navagraha data, deliberately free of any three.js import.
 *
 * The scene, the hero carousel and the card grid all read from here. Keeping the
 * data in its own module means a component can import the grahas without dragging
 * three.js into the initial bundle - or into a jsdom test, where WebGL does not
 * exist and the dynamic import inside useThreeScene would be the only thing that
 * needs it.
 */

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

export const GRAHA_NAMES = GRAHAS.map((g) => g.name);
