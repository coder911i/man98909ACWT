const { standardGroups, kindOfProduct, STYLE_GROUP_NAME, RING_SIZE_GROUP_NAME, CERTIFICATE_GROUP_NAME } = require('../src/services/productOptions/standardOptions');
const { priceItem } = require('../src/services/orderItemPricing');
const { planSeed, applyPlan, clientKnowsConditions } = require('../prisma/seedProductOptions');

// ---- An independent copy of the pricing that used to live in the product page (ProductDetails.js).
// The standard options must reproduce it for every configuration a buyer could make.
const OLD = {
  ring: { RD1: 3000, RD10: 350, RD2: 2500, RD3: 3000, RD4: 2500, RD5: 2000, RD6: 3000, RD7: 1200, RD8: 1500, RD9: 700 },
  ringSilver: { RD1: 8000, RD10: 1600, RD2: 7500, RD3: 8000, RD4: 7500, RD5: 6000, RD6: 7500, RD7: 2300, RD8: 3500, RD9: 1800 },
  pendant: { PD1: 1200, PD2: 600, PD3: 500, PD4: 500, PD5: 600, PD6: 500, PD7: 700 },
  pendantSilver: { PD1: 2200, PD2: 1300, PD3: 1300, PD4: 1200, PD5: 1200, PD6: 1200, PD7: 1300 },
  bracelet: { BR1: 3000 },
  braceletSilver: { BR1: 12000 },
  metal: { Copper: 200, Silver: 500, Ashtadhatu: 700, Panchdhatu: 600 }
};
const oldGemstoneExtra = (style, metal, design) => {
  if (style === 'loose') return 0;
  const silver = metal === 'Silver';
  if (style === 'ring') return (silver ? OLD.ringSilver : OLD.ring)[design];
  if (style === 'pendant') return (silver ? OLD.pendantSilver : OLD.pendant)[design];
  return (silver ? OLD.braceletSilver : OLD.bracelet)[design];
};
const oldRudrakshaExtra = (style, metal, design) => (style === 'pendant' ? OLD.metal[metal] + (design === 'PDS1' ? 200 : 0) : 0);

// give the groups ids, the way the database would
const withIds = (groups) => groups.map((g, gi) => ({ ...g, id: `g${gi}`, choices: g.choices.map((c, ci) => ({ ...c, id: `g${gi}c${ci}` })) }));
const idOf = (groups, label) => groups.flatMap((g) => g.choices).find((c) => c.label === label).id;
const product = { id: 'p', name: 'Test', price: 1000 };

describe('standard gemstone options reproduce the old page pricing', () => {
  const groups = withIds(standardGroups('gemstone'));
  const styleGroup = groups.find((g) => g.name === STYLE_GROUP_NAME);

  it('has Style/Metal/Design, Ring size and Lab certificate, in that order', () => {
    expect(groups.map((g) => g.name)).toEqual([STYLE_GROUP_NAME, RING_SIZE_GROUP_NAME, CERTIFICATE_GROUP_NAME]);
    expect(groups.map((g) => g.displayOrder)).toEqual([0, 1, 2]);
  });

  it('has exactly one choice per configuration: Loose + (10+7+1 designs) x 4 metals = 73', () => {
    expect(styleGroup.choices).toHaveLength(73);
  });

  it('every ring / pendant / bracelet x metal x design costs what the old page charged', () => {
    const metals = ['Ashtadhatu', 'Panchdhatu', 'Copper', 'Silver'];
    const designs = { ring: Object.keys(OLD.ring), pendant: Object.keys(OLD.pendant), bracelet: Object.keys(OLD.bracelet) };
    let checked = 0;
    for (const [style, codes] of Object.entries(designs)) {
      for (const metal of metals) {
        for (const code of codes) {
          const label = [style[0].toUpperCase() + style.slice(1), metal, code].join(' › ');
          const picks = [idOf(groups, label)];
          if (style === 'ring') picks.push(idOf(groups, '6')); // a ring needs a size
          const { unitPrice } = priceItem(product, 1, picks, groups);
          expect({ label, unitPrice }).toEqual({ label, unitPrice: 1000 + oldGemstoneExtra(style, metal, code) });
          checked += 1;
        }
      }
    }
    expect(checked).toBe(72);
  });

  it('Loose adds nothing', () => {
    expect(priceItem(product, 1, [idOf(groups, 'Loose')], groups).unitPrice).toBe(1000);
  });

  it('a ring needs a size (4 to 20), a pendant or loose stone does not', () => {
    const ring = idOf(groups, 'Ring › Silver › RD1');
    expect(() => priceItem(product, 1, [ring], groups)).toThrow(/'Ring size' is required/);
    expect(() => priceItem(product, 1, [ring, idOf(groups, '20')], groups)).not.toThrow();
    expect(groups[1].choices.map((c) => c.label)).toEqual(Array.from({ length: 17 }, (_, i) => String(i + 4)));
    expect(() => priceItem(product, 1, [idOf(groups, 'Pendant › Copper › PD1')], groups)).not.toThrow();
    expect(() => priceItem(product, 1, [idOf(groups, 'Pendant › Copper › PD1'), idOf(groups, '6')], groups)).toThrow(/not available/);
  });

  it('uses the style picture for every design of that style, so the selector can show it', () => {
    const ringChoices = styleGroup.choices.filter((c) => c.label.startsWith('Ring'));
    expect(new Set(ringChoices.map((c) => c.imageUrl)).size).toBe(1);
    expect(styleGroup.choices.every((c) => c.imageUrl)).toBe(true);
  });

  it('keeps designs in natural order (RD2 before RD10)', () => {
    const rings = styleGroup.choices.filter((c) => c.label.startsWith('Ring › Silver')).map((c) => c.label.split(' › ')[2]);
    expect(rings).toEqual(['RD1', 'RD2', 'RD3', 'RD4', 'RD5', 'RD6', 'RD7', 'RD8', 'RD9', 'RD10']);
  });
});

describe('standard rudraksha options reproduce the old page pricing', () => {
  const groups = withIds(standardGroups('rudraksha'));

  it('has Style/Metal/Design and Lab certificate: Loose + 4 metals x (Plain, PDS1) = 9', () => {
    expect(groups.map((g) => g.name)).toEqual([STYLE_GROUP_NAME, CERTIFICATE_GROUP_NAME]);
    expect(groups[0].choices).toHaveLength(9);
  });

  it('loose, and every pendant metal with or without the PDS1 design, cost what the old page charged', () => {
    expect(priceItem(product, 1, [idOf(groups, 'Loose')], groups).unitPrice).toBe(1000 + oldRudrakshaExtra('loose'));
    for (const metal of ['Copper', 'Silver', 'Ashtadhatu', 'Panchdhatu']) {
      for (const design of ['Plain', 'PDS1']) {
        const { unitPrice } = priceItem(product, 1, [idOf(groups, `Pendant › ${metal} › ${design}`)], groups);
        expect({ metal, design, unitPrice }).toEqual({ metal, design, unitPrice: 1000 + oldRudrakshaExtra('pendant', metal, design) });
      }
    }
  });

  it('the pendant card shows the pendant picture and PDS1 its own (Plain comes first)', () => {
    const copper = groups[0].choices.filter((c) => c.label.startsWith('Pendant › Copper'));
    expect(copper.map((c) => c.label.split(' › ')[2])).toEqual(['Plain', 'PDS1']);
    expect(copper[0].imageUrl).not.toBe(copper[1].imageUrl);
  });
});

describe('standard lab certificates reproduce the old page pricing', () => {
  const groups = withIds(standardGroups('rudraksha'));
  const loose = idOf(groups, 'Loose');

  it('none, general (+200), X-ray (+500) or both (+700), all optional', () => {
    const price = (...labels) => priceItem(product, 1, [loose, ...labels.map((l) => idOf(groups, l))], groups).unitPrice;
    expect(price()).toBe(1000);
    expect(price('General certificate')).toBe(1200);
    expect(price('X-ray certificate')).toBe(1500);
    expect(price('General certificate', 'X-ray certificate')).toBe(1700);
  });
});

describe('quantity and options together (the original bug, end to end)', () => {
  it('2 x (silver ring RD1 size 6 + both certificates) charges the whole configuration twice', () => {
    const groups = withIds(standardGroups('gemstone'));
    const picks = ['Ring › Silver › RD1', '6', 'General certificate', 'X-ray certificate'].map((l) => idOf(groups, l));
    const r = priceItem(product, 2, picks, groups);
    expect(r.unitPrice).toBe(1000 + 8000 + 200 + 500);
    expect(r.lineTotal).toBe(2 * 9700);
  });
});

describe('which products get which set', () => {
  it('uses the text rule the product page used (category, subcategory and name); rudraksha wins', () => {
    expect(kindOfProduct({ name: '5 Mukhi', category: { name: 'Rudrakshas' } })).toBe('rudraksha');
    expect(kindOfProduct({ name: 'Ruby', category: { name: 'Gemstones' } })).toBe('gemstone');
    expect(kindOfProduct({ name: 'Blue Sapphire', category: { name: 'Shop' }, subcategory: { name: 'Gemstone Rings' } })).toBe('gemstone');
    expect(kindOfProduct({ name: 'Rudraksha Gemstone Mala', category: { name: 'Shop' } })).toBe('rudraksha');
    expect(kindOfProduct({ name: 'Tulsi Mala', category: { name: 'Tulsi Product' } })).toBeNull();
    expect(kindOfProduct({ name: 'X' })).toBeNull();
  });

  it('plans only matching products, and only groups they do not have yet (safe to re-run)', () => {
    const products = [
      { id: '1', name: '1 Mukhi', category: { name: 'Rudrakshas' }, optionGroups: [] },
      { id: '2', name: 'Ruby', category: { name: 'Gemstones' }, optionGroups: [] },
      { id: '3', name: 'Tulsi Mala', category: { name: 'Tulsi' }, optionGroups: [] },
      { id: '4', name: '2 Mukhi', category: { name: 'Rudrakshas' }, optionGroups: [{ name: STYLE_GROUP_NAME }] }, // admin already set this up
      { id: '5', name: '3 Mukhi', category: { name: 'Rudrakshas' }, optionGroups: [{ name: STYLE_GROUP_NAME }, { name: CERTIFICATE_GROUP_NAME.toUpperCase() }] }
    ];
    const plan = planSeed(products);
    expect(plan.map((p) => [p.productId, p.kind, p.groups.map((g) => g.name)])).toEqual([
      ['1', 'rudraksha', [STYLE_GROUP_NAME, CERTIFICATE_GROUP_NAME]],
      ['2', 'gemstone', [STYLE_GROUP_NAME, RING_SIZE_GROUP_NAME, CERTIFICATE_GROUP_NAME]],
      ['4', 'rudraksha', [CERTIFICATE_GROUP_NAME]] // only the missing certificate group; their own style group is untouched
    ]);
    // running the plan's result again finds nothing left to do
    const after = products.map((p) => ({ ...p, optionGroups: [...p.optionGroups, ...(plan.find((x) => x.productId === p.id)?.groups || [])] }));
    expect(planSeed(after)).toEqual([]);
  });

  it('every planned group is valid for the option API (names, lengths, numbers)', () => {
    for (const kind of ['rudraksha', 'gemstone']) {
      for (const g of standardGroups(kind)) {
        expect(g.name.length).toBeLessThanOrEqual(100);
        expect(['single', 'multiple']).toContain(g.selectionType);
        for (const c of g.choices) {
          expect(c.label.length).toBeGreaterThan(0);
          expect(c.label.length).toBeLessThanOrEqual(150);
          expect(Number.isFinite(c.priceDelta)).toBe(true);
          expect((c.imageUrl || '').length).toBeLessThanOrEqual(255);
        }
        expect(new Set(g.choices.map((c) => c.label)).size).toBe(g.choices.length); // no duplicate labels
      }
    }
  });
});

describe('applying the seed', () => {
  const plan = planSeed([
    { id: '1', name: 'Ruby', category: { name: 'Gemstones' }, optionGroups: [] },
    { id: '2', name: '1 Mukhi', category: { name: 'Rudrakshas' }, optionGroups: [] }
  ]);

  it('creates the groups of each product in ONE transaction, so a product is never left half set up', async () => {
    const transactions = [];
    const prisma = {
      productOptionGroup: { create: jest.fn((args) => ({ op: 'create', args })) },
      $transaction: jest.fn(async (ops) => {
        transactions.push(ops);
      })
    };
    await applyPlan(prisma, plan);

    expect(transactions).toHaveLength(2); // one per product
    expect(transactions[0]).toHaveLength(3); // gemstone: style, ring size, certificate - together
    expect(transactions[1]).toHaveLength(2); // rudraksha: style, certificate - together
    const ringSize = transactions[0][1].args.data;
    expect(ringSize).toMatchObject({ productId: '1', name: 'Ring size', showWhenGroup: STYLE_GROUP_NAME, showWhenPath: 'Ring' });
    expect(ringSize.choices.create).toHaveLength(17);
  });

  it('a failure in one product leaves the products after it untouched and reports the error', async () => {
    const prisma = {
      productOptionGroup: { create: jest.fn((args) => args) },
      $transaction: jest.fn(async () => {
        throw new Error('boom');
      })
    };
    await expect(applyPlan(prisma, plan)).rejects.toThrow('boom');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('refuses to run when the generated Prisma client does not know the new columns', () => {
    const client = (fields) => ({ dmmf: { datamodel: { models: [{ name: 'ProductOptionGroup', fields: fields.map((name) => ({ name })) }] } } });
    expect(clientKnowsConditions(client(['id', 'name', 'showWhenGroup', 'showWhenPath']))).toBe(true);
    expect(clientKnowsConditions(client(['id', 'name']))).toBe(false); // the situation that just happened
    expect(clientKnowsConditions(client(['showWhenGroup']))).toBe(false);
    expect(clientKnowsConditions(undefined)).toBe(false);
  });
});
