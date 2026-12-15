/**
 * The standard option groups for rudraksha and gemstone products, exactly reproducing the
 * pricing that used to be hard-coded in the product page. Loaded by prisma/seedProductOptions.js;
 * after that the admin edits them per product (Admin -> Products -> Options).
 *
 * Convention: one choice = one purchasable configuration, labelled as a path with " › ", and
 * the group name carries the step titles ("Style › Metal › Design"). The product page turns the
 * paths into the same step-by-step selector as before, and the server prices the chosen choice
 * exactly - so a configuration can never be mis-priced or half-selected.
 */

const SEP = ' › ';

// ---------------------------------------------------------------- price tables
// Copied from the product page they replace; tests/standardOptions.test.js pins them.

const GEM_RING = { RD1: 3000, RD2: 2500, RD3: 3000, RD4: 2500, RD5: 2000, RD6: 3000, RD7: 1200, RD8: 1500, RD9: 700, RD10: 350 };
const GEM_RING_SILVER = { RD1: 8000, RD2: 7500, RD3: 8000, RD4: 7500, RD5: 6000, RD6: 7500, RD7: 2300, RD8: 3500, RD9: 1800, RD10: 1600 };
const GEM_PENDANT = { PD1: 1200, PD2: 600, PD3: 500, PD4: 500, PD5: 600, PD6: 500, PD7: 700 };
const GEM_PENDANT_SILVER = { PD1: 2200, PD2: 1300, PD3: 1300, PD4: 1200, PD5: 1200, PD6: 1200, PD7: 1300 };
const GEM_BRACELET = { BR1: 3000 };
const GEM_BRACELET_SILVER = { BR1: 12000 };

// Gemstone metals add nothing themselves; Silver switches the design to its own price list.
const GEM_METALS = ['Ashtadhatu', 'Panchdhatu', 'Copper', 'Silver'];
const GEM_STYLES = [
  { name: 'Ring', regular: GEM_RING, silver: GEM_RING_SILVER },
  { name: 'Pendant', regular: GEM_PENDANT, silver: GEM_PENDANT_SILVER },
  { name: 'Bracelet', regular: GEM_BRACELET, silver: GEM_BRACELET_SILVER }
];

// Rudraksha pendants: the metal itself is charged, the PDS1 design adds a flat amount.
const RUDRAKSHA_METALS = { Copper: 200, Silver: 500, Ashtadhatu: 700, Panchdhatu: 600 };
const RUDRAKSHA_DESIGN_PRICE = 200;

const CERTIFICATES = [
  { label: 'General certificate', price: 200 },
  { label: 'X-ray certificate', price: 500 }
];

const RING_SIZES = Array.from({ length: 17 }, (_, i) => i + 4); // 4 .. 20

// ---------------------------------------------------------------------- images
const IMAGES = {
  rudraksha: {
    loose: 'https://res.cloudinary.com/jywcntyg/image/upload/v1786894243/image_apak6u.webp',
    pendant: 'https://res.cloudinary.com/jywcntyg/image/upload/v1786894243/image_1_ve7mje.webp',
    PDS1: 'https://res.cloudinary.com/jywcntyg/image/upload/v1786892764/image_b2czvm.png'
  },
  gemstone: {
    loose: 'https://res.cloudinary.com/dbb2hkjri/image/upload/v1786950517/image_cm8qfg.png',
    Ring: 'https://res.cloudinary.com/dbb2hkjri/image/upload/v1786950517/image_uiq9tq.webp',
    Pendant: 'https://res.cloudinary.com/dbb2hkjri/image/upload/v1786950516/image_1_ji1fkb.webp',
    Bracelet: 'https://res.cloudinary.com/dbb2hkjri/image/upload/v1786950516/image_2_ywbfza.webp'
  }
};

// "RD2" before "RD10"
const byCode = (a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, ''));

const choice = (label, priceDelta, imageUrl) => ({ label, priceDelta, ...(imageUrl ? { imageUrl } : {}) });

const STYLE_GROUP_NAME = ['Style', 'Metal', 'Design'].join(SEP);
const RING_SIZE_GROUP_NAME = 'Ring size';
const CERTIFICATE_GROUP_NAME = 'Lab certificate';

// ---------------------------------------------------------------------- groups
const rudrakshaStyleGroup = () => {
  const choices = [choice('Loose', 0, IMAGES.rudraksha.loose)];
  for (const [metal, metalPrice] of Object.entries(RUDRAKSHA_METALS)) {
    // "Plain" comes first, so the Pendant card shows the pendant picture and PDS1 shows its own
    choices.push(choice(['Pendant', metal, 'Plain'].join(SEP), metalPrice, IMAGES.rudraksha.pendant));
    choices.push(choice(['Pendant', metal, 'PDS1'].join(SEP), metalPrice + RUDRAKSHA_DESIGN_PRICE, IMAGES.rudraksha.PDS1));
  }
  return { name: STYLE_GROUP_NAME, selectionType: 'single', isRequired: true, choices };
};

const gemstoneStyleGroup = () => {
  const choices = [choice('Loose', 0, IMAGES.gemstone.loose)];
  for (const style of GEM_STYLES) {
    for (const metal of GEM_METALS) {
      const prices = metal === 'Silver' ? style.silver : style.regular;
      for (const code of Object.keys(prices).sort(byCode)) {
        choices.push(choice([style.name, metal, code].join(SEP), prices[code], IMAGES.gemstone[style.name]));
      }
    }
  }
  return { name: STYLE_GROUP_NAME, selectionType: 'single', isRequired: true, choices };
};

const ringSizeGroup = () => ({
  name: RING_SIZE_GROUP_NAME,
  selectionType: 'single',
  isRequired: true,
  // Only asked for when a ring was chosen above
  showWhenGroup: STYLE_GROUP_NAME,
  showWhenPath: 'Ring',
  choices: RING_SIZES.map((size) => choice(String(size), 0))
});

const certificateGroup = () => ({
  name: CERTIFICATE_GROUP_NAME,
  selectionType: 'multiple',
  isRequired: false,
  choices: CERTIFICATES.map((c) => choice(c.label, c.price))
});

/** Groups for a kind of product, in display order. `kind` is 'rudraksha' or 'gemstone'. */
const standardGroups = (kind) => {
  const groups = kind === 'rudraksha' ? [rudrakshaStyleGroup()] : kind === 'gemstone' ? [gemstoneStyleGroup(), ringSizeGroup()] : [];
  if (groups.length) groups.push(certificateGroup());
  return groups.map((group, index) => ({
    ...group,
    displayOrder: index,
    choices: group.choices.map((c, i) => ({ ...c, displayOrder: i }))
  }));
};

/** Which standard set a product gets, using the same text rule the product page used. Rudraksha wins over gemstone. */
const kindOfProduct = ({ name, category, subcategory }) => {
  const text = `${category?.name || ''} ${subcategory?.name || ''} ${name || ''}`.toLowerCase();
  if (text.includes('rudraksha')) return 'rudraksha';
  if (text.includes('gemstone')) return 'gemstone';
  return null;
};

module.exports = {
  SEP,
  STYLE_GROUP_NAME,
  RING_SIZE_GROUP_NAME,
  CERTIFICATE_GROUP_NAME,
  standardGroups,
  kindOfProduct,
  // exposed so the tests can pin the prices against the originals
  TABLES: { GEM_RING, GEM_RING_SILVER, GEM_PENDANT, GEM_PENDANT_SILVER, GEM_BRACELET, GEM_BRACELET_SILVER, RUDRAKSHA_METALS, RUDRAKSHA_DESIGN_PRICE, CERTIFICATES, RING_SIZES }
};
