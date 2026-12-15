const { priceItem, activeGroupIds, isUnderPath, ItemPricingError } = require('../src/services/orderItemPricing');

const product = { id: 'p1', name: '5 Mukhi', price: 1000 };

const choice = (id, label, priceDelta = 0) => ({ id, label, priceDelta });
const group = (id, name, choices, extra = {}) => ({ id, name, selectionType: 'single', isRequired: false, choices, ...extra });

// Style > Metal > Design (required) + Ring size (required, only for rings) + Certificate (multiple)
const style = group(
  'g-style',
  'Style › Metal › Design',
  [
    choice('loose', 'Loose', 0),
    choice('ring-silver-1', 'Ring › Silver › RD1', 8000),
    choice('ring-copper-1', 'Ring › Copper › RD1', 3000),
    choice('pendant-silver-1', 'Pendant › Silver › PD1', 2200)
  ],
  { isRequired: true }
);
const ringSize = group('g-size', 'Ring size', [choice('s6', '6'), choice('s7', '7')], {
  isRequired: true,
  showWhenGroup: 'Style › Metal › Design',
  showWhenPath: 'Ring'
});
const cert = group('g-cert', 'Lab certificate', [choice('gen', 'General certificate', 200), choice('xray', 'X-ray certificate', 500)], {
  selectionType: 'multiple'
});
const groups = [style, ringSize, cert];

const fails = (fn, pattern) => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ItemPricingError);
    expect(e.statusCode).toBe(400);
    expect(e.message).toMatch(pattern);
    return;
  }
  throw new Error('expected an ItemPricingError');
};

describe('isUnderPath', () => {
  it('matches the path itself and anything deeper, ignoring case and spacing', () => {
    expect(isUnderPath('Ring', 'Ring')).toBe(true);
    expect(isUnderPath('Ring › Silver › RD1', 'Ring')).toBe(true);
    expect(isUnderPath('ring › silver', ' RING ')).toBe(true);
    expect(isUnderPath('Ring › Silver › RD1', 'Ring › Silver')).toBe(true);
  });
  it('does not match a different step that merely starts with the same letters', () => {
    expect(isUnderPath('Ringlet', 'Ring')).toBe(false);
    expect(isUnderPath('Pendant › Ring', 'Ring')).toBe(false);
    expect(isUnderPath('Loose', 'Ring')).toBe(false);
  });
  it('an empty path matches everything', () => {
    expect(isUnderPath('Loose', '')).toBe(true);
  });
});

describe('activeGroupIds', () => {
  it('unconditional groups always apply; a conditional one only once its path is chosen', () => {
    expect([...activeGroupIds(groups, [])].sort()).toEqual(['g-cert', 'g-style']);
    expect([...activeGroupIds(groups, ['loose'])].sort()).toEqual(['g-cert', 'g-style']);
    expect([...activeGroupIds(groups, ['pendant-silver-1'])].sort()).toEqual(['g-cert', 'g-style']);
    expect([...activeGroupIds(groups, ['ring-silver-1'])].sort()).toEqual(['g-cert', 'g-size', 'g-style']);
  });

  it('follows a chain of conditions (A -> B -> C)', () => {
    const a = group('a', 'A', [choice('a1', 'Yes')]);
    const b = group('b', 'B', [choice('b1', 'Big')], { showWhenGroup: 'A', showWhenPath: 'Yes' });
    const c = group('c', 'C', [choice('c1', 'x')], { showWhenGroup: 'B', showWhenPath: 'Big' });
    expect([...activeGroupIds([c, b, a], ['a1', 'b1'])].sort()).toEqual(['a', 'b', 'c']);
    expect([...activeGroupIds([c, b, a], ['b1'])].sort()).toEqual(['a']); // B needs A first
  });

  it('terminates on circular or self-referencing conditions', () => {
    const x = group('x', 'X', [choice('x1', 'a')], { showWhenGroup: 'Y', showWhenPath: 'b' });
    const y = group('y', 'Y', [choice('y1', 'b')], { showWhenGroup: 'X', showWhenPath: 'a' });
    expect(activeGroupIds([x, y], ['x1', 'y1']).size).toBe(0);
    const self = group('s', 'S', [choice('s1', 'a')], { showWhenGroup: 'S', showWhenPath: 'a' });
    expect(activeGroupIds([self], ['s1']).size).toBe(0);
  });
});

describe('priceItem - price', () => {
  it('a product without options costs its price times the quantity', () => {
    const r = priceItem(product, 3, [], []);
    expect(r).toMatchObject({ unitPrice: 1000, lineTotal: 3000, selectedChoices: [] });
  });

  it('adds the chosen options to ONE piece, then multiplies by the quantity', () => {
    // silver ring RD1 (+8000) in size 6, with both certificates (+700), two pieces
    const r = priceItem(product, 2, ['ring-silver-1', 's6', 'gen', 'xray'], groups);
    expect(r.unitPrice).toBe(9700);
    expect(r.lineTotal).toBe(19400);
    expect(r.selectedChoices.map((c) => c.id)).toEqual(['ring-silver-1', 's6', 'gen', 'xray']);
    expect(r.selectedChoices[0].group.name).toBe('Style › Metal › Design');
  });

  it('the same configuration costs what its single choice says (loose = no extra)', () => {
    expect(priceItem(product, 1, ['loose'], groups).unitPrice).toBe(1000);
    expect(priceItem(product, 1, ['ring-copper-1', 's7'], groups).unitPrice).toBe(4000);
    expect(priceItem(product, 1, ['pendant-silver-1'], groups).unitPrice).toBe(3200);
  });

  it('counts a choice sent twice only once', () => {
    expect(priceItem(product, 1, ['loose', 'gen', 'gen', 'gen'], groups).unitPrice).toBe(1200);
  });

  it('rounds to the paisa instead of drifting', () => {
    const p = { id: 'p', name: 'X', price: 2344.99 };
    expect(priceItem(p, 3, [], []).lineTotal).toBe(7034.97);
    expect(priceItem({ ...p, price: 0.1 }, 3, [], []).lineTotal).toBe(0.3);
  });
});

describe('priceItem - rules', () => {
  it('requires a required group, but only when that group applies', () => {
    fails(() => priceItem(product, 1, [], groups), /'Style › Metal › Design' is required/);
    fails(() => priceItem(product, 1, ['ring-silver-1'], groups), /'Ring size' is required/); // a ring needs its size
    expect(() => priceItem(product, 1, ['loose'], groups)).not.toThrow(); // loose needs no size
    expect(() => priceItem(product, 1, ['pendant-silver-1'], groups)).not.toThrow();
  });

  it('rejects a choice from a group that does not apply to the selection', () => {
    fails(() => priceItem(product, 1, ['loose', 's6'], groups), /'6' \(Ring size\) is not available with your other selections/);
    fails(() => priceItem(product, 1, ['pendant-silver-1', 's6'], groups), /not available with your other selections/);
  });

  it('allows one choice per single group and any number per multiple group', () => {
    fails(() => priceItem(product, 1, ['loose', 'ring-silver-1'], groups), /Only one choice may be selected for 'Style › Metal › Design'/);
    expect(() => priceItem(product, 1, ['loose', 'gen', 'xray'], groups)).not.toThrow();
  });

  it('rejects an id that belongs to another product, and a non-list', () => {
    fails(() => priceItem(product, 1, ['loose', 'someone-elses'], groups), /Choice with ID someone-elses does not belong to product '5 Mukhi'/);
    fails(() => priceItem(product, 1, 'loose', groups), /must be a list/);
  });

  it('a coupon preview does not insist on required options, but still checks everything else', () => {
    const preview = { enforceRequired: false };
    expect(priceItem(product, 2, [], groups, preview).lineTotal).toBe(2000);
    expect(priceItem(product, 1, ['ring-silver-1'], groups, preview).unitPrice).toBe(9000); // size still missing: fine for a preview
    fails(() => priceItem(product, 1, ['loose', 's6'], groups, preview), /not available/);
    fails(() => priceItem(product, 1, ['loose', 'ring-silver-1'], groups, preview), /Only one choice/);
  });
});
