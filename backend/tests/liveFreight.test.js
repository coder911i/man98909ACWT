const { computeCharges, SHIPPING_RATE_MODES } = require('../src/services/settings.service');

/**
 * PRD H6.10 — the freight engine.
 *
 * The delivery charge can come from Shiprocket's own quote for the customer's
 * address, or from the admin's flat fee. Which one is a setting, not a hard-coded
 * rule, and the free-shipping threshold is the admin's promise in both modes.
 *
 * The failure this guards against is charging zero because a vendor call failed.
 */

const base = {
  shippingFee: 99,
  freeShippingAbove: null,
  codFee: 49,
  shippingRateMode: 'flat'
};

describe('flat mode (the default)', () => {
  it('charges the configured fee and ignores any quote', () => {
    const charges = computeCharges(base, 1000, 'payu', { freight: 250 });
    expect(charges.shippingFee).toBe(99);
    expect(charges.shippingSource).toBe('flat');
  });

  it('is what an existing install gets, because the column defaults to flat', () => {
    expect(SHIPPING_RATE_MODES).toContain('flat');
  });
});

describe('live mode', () => {
  const live = { ...base, shippingRateMode: 'live' };

  it('uses the courier quote for this address', () => {
    const charges = computeCharges(live, 1000, 'payu', { freight: 250, codCharge: 30 });
    expect(charges.shippingFee).toBe(250);
    expect(charges.shippingSource).toBe('shiprocket');
  });

  it('uses the courier COD surcharge when one is quoted', () => {
    const charges = computeCharges(live, 1000, 'cod', { freight: 250, codCharge: 30 });
    expect(charges.codFee).toBe(30);
  });

  it('falls back to the configured COD fee when the quote has none', () => {
    const charges = computeCharges(live, 1000, 'cod', { freight: 250, codCharge: null });
    expect(charges.codFee).toBe(49);
  });

  it('charges nothing extra for a prepaid order', () => {
    const charges = computeCharges(live, 1000, 'payu', { freight: 250, codCharge: 30 });
    expect(charges.codFee).toBe(0);
  });
});

describe('never charges zero because a vendor call failed', () => {
  const live = { ...base, shippingRateMode: 'live' };

  it('falls back to the flat fee when there is no quote at all', () => {
    // Shiprocket unreachable, unconfigured, or the PIN served with no price.
    [null, undefined, {}, { freight: null }, { freight: 'n/a' }].forEach((quote) => {
      const charges = computeCharges(live, 1000, 'payu', quote);
      expect(charges.shippingFee).toBe(99);
      expect(charges.shippingSource).toBe('flat');
    });
  });

  it('treats a zero quote as a real zero, not as missing', () => {
    // A courier that genuinely quotes free delivery should not be overridden.
    const charges = computeCharges(live, 1000, 'payu', { freight: 0 });
    expect(charges.shippingFee).toBe(0);
    expect(charges.shippingSource).toBe('shiprocket');
  });

  it('never returns a negative charge', () => {
    const charges = computeCharges(live, 1000, 'payu', { freight: -50 });
    expect(charges.shippingFee).toBe(0);
  });
});

describe('the free-shipping threshold wins in both modes', () => {
  it('in flat mode', () => {
    const charges = computeCharges({ ...base, freeShippingAbove: 999 }, 1000, 'payu');
    expect(charges.shippingFee).toBe(0);
    expect(charges.shippingSource).toBe('free-threshold');
  });

  it('in live mode, even when the courier quotes a price', () => {
    const charges = computeCharges(
      { ...base, shippingRateMode: 'live', freeShippingAbove: 999 },
      1000,
      'payu',
      { freight: 250 }
    );
    expect(charges.shippingFee).toBe(0);
    expect(charges.shippingSource).toBe('free-threshold');
  });

  it('does not trigger below the threshold', () => {
    const charges = computeCharges({ ...base, freeShippingAbove: 5000 }, 1000, 'payu');
    expect(charges.shippingFee).toBe(99);
  });
});
