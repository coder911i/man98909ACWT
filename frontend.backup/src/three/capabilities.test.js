import { supportsWebGL, prefersReducedMotion, detectQuality, particleBudget, QUALITY } from "./capabilities";

const fakeWindow = ({ webgl = true, reducedMotion = false, width = 1440, memory = 8 } = {}) => {
  const canvas = {
    getContext: () => (webgl ? { getExtension: () => null } : null),
  };

  return {
    innerWidth: width,
    devicePixelRatio: 2,
    navigator: { deviceMemory: memory },
    document: { createElement: () => canvas },
    matchMedia: (query) => ({ matches: query.includes("reduce") ? reducedMotion : false }),
  };
};

describe("3D capability probe", () => {
  it("reports WebGL availability from the real context probe", () => {
    expect(supportsWebGL(fakeWindow({ webgl: true }))).toBe(true);
    expect(supportsWebGL(fakeWindow({ webgl: false }))).toBe(false);
  });

  it("treats a missing environment as unsupported instead of throwing", () => {
    expect(supportsWebGL(null)).toBe(false);
    expect(supportsWebGL({})).toBe(false);
  });

  it("reads the reduce-motion preference", () => {
    expect(prefersReducedMotion(fakeWindow({ reducedMotion: true }))).toBe(true);
    expect(prefersReducedMotion(fakeWindow({ reducedMotion: false }))).toBe(false);
  });

  it("switches the whole layer off without WebGL or with reduced motion", () => {
    expect(detectQuality(fakeWindow({ webgl: false }))).toBe(QUALITY.OFF);
    expect(detectQuality(fakeWindow({ reducedMotion: true }))).toBe(QUALITY.OFF);
  });

  it("drops to the low tier on phones and low-memory devices", () => {
    expect(detectQuality(fakeWindow({ width: 390 }))).toBe(QUALITY.LOW);
    expect(detectQuality(fakeWindow({ memory: 2 }))).toBe(QUALITY.LOW);
    expect(detectQuality(fakeWindow({ width: 1440, memory: 8 }))).toBe(QUALITY.HIGH);
  });

  it("keeps the particle budget proportional to the tier", () => {
    expect(particleBudget(QUALITY.OFF)).toBe(0);
    expect(particleBudget(QUALITY.LOW)).toBeLessThan(particleBudget(QUALITY.HIGH));
  });
});
