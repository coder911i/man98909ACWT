/**
 * Data guard for the Navagraha scene.
 *
 * The scene itself needs WebGL and is covered by the visual check, but the graha
 * definitions drive three places at once - the 3D bodies, the hero carousel and
 * the card grid. If one of them loses an entry, the three drift apart silently.
 */

// three is only imported for its constants; the module builds no renderer at
// import time, so this is safe under jsdom.
import { GRAHAS, SURYA, GRAHA_NAMES } from "./grahaScene";

const EXPECTED = ["Chandra", "Mangal", "Budh", "Guru", "Shukra", "Shani", "Rahu", "Ketu"];

describe("navagraha data", () => {
  it("has the eight orbiting grahas plus Surya, nine in total", () => {
    expect(GRAHAS).toHaveLength(8);
    expect([SURYA, ...GRAHAS]).toHaveLength(9);
  });

  it("names them in traditional order", () => {
    expect(GRAHA_NAMES).toEqual(EXPECTED);
    expect(SURYA.name).toBe("Surya");
  });

  it("gives every graha what the card and carousel need to render", () => {
    for (const graha of [SURYA, ...GRAHAS]) {
      expect(typeof graha.name).toBe("string");
      expect(graha.name.length).toBeGreaterThan(0);
      // Devanagari label
      expect(typeof graha.vedic).toBe("string");
      expect(graha.vedic.length).toBeGreaterThan(0);
      // English name and traditional signification
      expect(typeof graha.english).toBe("string");
      expect(typeof graha.meaning).toBe("string");
      // Accent used by the card hairline and the carousel
      expect(graha.accent).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("keeps orbital distances in increasing order, so no two orbits cross", () => {
    const distances = GRAHAS.map((g) => g.distance);
    const sorted = [...distances].sort((a, b) => a - b);
    expect(distances).toEqual(sorted);
    // Each orbit is further out than the one before it.
    for (let i = 1; i < distances.length; i += 1) {
      expect(distances[i]).toBeGreaterThan(distances[i - 1]);
    }
  });

  it("gives Shani a ring, because Saturn without one is not Shani", () => {
    const shani = GRAHAS.find((g) => g.id === "shani");
    expect(shani.ring).toBe(true);
  });

  it("marks Rahu and Ketu as nodes rather than solid planets", () => {
    // They are lunar nodes, not physical bodies - the scene draws them differently.
    expect(GRAHAS.find((g) => g.id === "rahu").node).toBe(true);
    expect(GRAHAS.find((g) => g.id === "ketu").node).toBe(true);
  });
});
