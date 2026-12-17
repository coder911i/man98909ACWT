const { pricingFor } = require('../src/services/consultation.service');

/**
 * PRD H7.5 — payment is a per-service switch.
 *
 * A free introductory call and a paid chart reading live side by side, so the
 * toggle sits on the consultant-and-service pairing.
 *
 * The rule is tested as a pure function rather than through the HTTP layer: the
 * slot machinery around a booking is a lot of setup for a decision this small, and
 * a test that mocks all of it mostly proves the mocks work.
 */

const consultant = { defaultFee: '1000.00' };

describe('per-service payment toggle (PRD H7.5)', () => {
  it('charges the pairing fee when payment is required', () => {
    const pricing = pricingFor(consultant, { fee: '1500.00', requiresPayment: true });
    expect(pricing.amount).toBe(1500);
    expect(pricing.status).toBe('pending_payment');
  });

  it('falls back to the consultant default fee when the pairing has none', () => {
    const pricing = pricingFor(consultant, { fee: null, requiresPayment: true });
    expect(pricing.amount).toBe(1000);
  });

  it('a free pairing costs nothing and is confirmed straight away', () => {
    const pricing = pricingFor(consultant, { fee: '1500.00', requiresPayment: false });

    expect(pricing.amount).toBe(0);
    // Not pending_payment: a free session is not waiting for money it will never
    // take, and it must not be swept up by the 15-minute hold release.
    expect(pricing.status).toBe('confirmed');
  });

  it('treats a missing link as payable rather than silently free', () => {
    // Absent data must fail towards charging, not towards giving the session away.
    const pricing = pricingFor(consultant, null);
    expect(pricing.requiresPayment).toBe(true);
    expect(pricing.amount).toBe(1000);
  });

  it('only an explicit false turns payment off', () => {
    // undefined, null and 0 are not "free" — only a real false is.
    [undefined, null, 0, ''].forEach((value) => {
      const pricing = pricingFor(consultant, { fee: '500.00', requiresPayment: value });
      expect(pricing.requiresPayment).toBe(true);
      expect(pricing.amount).toBe(500);
    });
  });
});
