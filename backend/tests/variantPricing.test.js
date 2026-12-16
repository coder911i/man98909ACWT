const { priceItem } = require('../src/services/orderItemPricing');

/**
 * PRD H6.5 — a variant with its own price.
 *
 * The parent's price is the "from" figure for the cheapest variant, not a base to
 * add to. When a variant carries an absolute price, that price IS the line price.
 */

const product = {
  id: 'p1',
  name: 'Rudraksha Bracelet',
  price: '1000.00',
  optionGroups: [
    {
      id: 'g1',
      name: 'Size',
      selectionType: 'single',
      isRequired: true,
      displayOrder: 1,
      showWhenGroup: null,
      showWhenPath: null,
      choices: [
        { id: 'c1', label: 'Small', priceDelta: 0, price: null, displayOrder: 1 },
        { id: 'c2', label: 'Large', priceDelta: 200, price: null, displayOrder: 2 },
        { id: 'c3', label: 'Premium', priceDelta: 0, price: '2500.00', displayOrder: 3 }
      ]
    }
  ]
};

describe('variant pricing (PRD H6.5)', () => {
  it('adds the delta when the variant has no absolute price', () => {
    const result = priceItem(product, 1, ['c2'], product.optionGroups);
    expect(result.unitPrice).toBe(1200);
  });

  it('uses the parent price when the chosen variant has no price of its own', () => {
    const result = priceItem(product, 1, ['c1'], product.optionGroups);
    expect(result.unitPrice).toBe(1000);
  });

  it('replaces the parent price with the variant absolute price', () => {
    const result = priceItem(product, 1, ['c3'], product.optionGroups);

    // Not 1000 + 0. The variant IS 2500.
    expect(result.unitPrice).toBe(2500);
  });

  it('multiplies the variant price by quantity', () => {
    const result = priceItem(product, 3, ['c3'], product.optionGroups);
    expect(result.lineTotal).toBe(7500);
  });

  it('still adds a delta on top of the variant price', () => {
    const withDelta = {
      ...product,
      optionGroups: [
        product.optionGroups[0],
        {
          id: 'g2',
          name: 'Gift wrap',
          selectionType: 'single',
          isRequired: false,
          displayOrder: 2,
          showWhenGroup: null,
          showWhenPath: null,
          choices: [{ id: 'c9', label: 'Yes', priceDelta: 100, price: null, displayOrder: 1 }]
        }
      ]
    };

    const result = priceItem(withDelta, 1, ['c3', 'c9'], withDelta.optionGroups);

    expect(result.unitPrice).toBe(2600);
  });

  it('takes the highest when two variants both carry an absolute price', () => {
    // Ambiguous configuration. Under-charging is the mistake the shop cannot take
    // back, over-charging is one it can refund.
    const ambiguous = {
      ...product,
      optionGroups: [
        {
          id: 'g1', name: 'Size', selectionType: 'single', isRequired: true,
          displayOrder: 1, showWhenGroup: null, showWhenPath: null,
          choices: [
            { id: 'c3', label: 'Premium', priceDelta: 0, price: '2500.00', displayOrder: 1 },
            { id: 'c4', label: 'Deluxe', priceDelta: 0, price: '4000.00', displayOrder: 2 }
          ]
        },
        {
          id: 'g2', name: 'Finish', selectionType: 'single', isRequired: false,
          displayOrder: 2, showWhenGroup: null, showWhenPath: null,
          choices: [{ id: 'c9', label: 'Gold', priceDelta: 0, price: '3000.00', displayOrder: 1 }]
        }
      ]
    };

    const result = priceItem(ambiguous, 1, ['c3', 'c9'], ambiguous.optionGroups);

    // c3 is 2500, c9 is 3000 — c4 (4000) was not selected.
    expect(result.unitPrice).toBe(3000);
  });
});
