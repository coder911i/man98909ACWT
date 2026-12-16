// Canvas colours for the 3D scenes.
//
// WebGL cannot read CSS custom properties, so these values mirror the brand
// tokens in src/index.css (--c-gold, --c-ivory, --c-navy). They live here once
// so the two scenes cannot drift apart from each other; if the brand palette
// changes, change both places together.
export const PALETTE = Object.freeze({
  gold: 0xc9a227, // --c-gold
  goldLight: 0xe6cb6b, // --c-gold-light
  ivory: 0xf3ebdd, // between --c-ivory and --c-ivory-2
  aqua: 0x007f9e, // --c-aqua
  aquaLight: 0x33b5d1, // --c-aqua-light
  navy: 0x0b1b33, // --c-navy-2
  navyDeep: 0x071a2f, // --c-navy
});
