import { computeAdvance, computeCharges, computeCheckout, computePrepaidDiscount, formatDeliveryWindow } from "./checkoutTotals";

// The same settings and expected numbers as astro-backend/tests/checkoutRules.test.js, so the page and
// the server agree on every figure.
const base = {
  shippingFee: 99,
  freeShippingAbove: 1000,
  codFee: 30,
  codEnabled: true,
  codAdvanceEnabled: false,
  codAdvanceAbove: 1500,
  codAdvanceAmount: 49,
  codAdvanceHighAbove: null,
  codAdvanceHighAmount: 99,
  codAdvanceCoversDelivery: false,
  prepaidDiscountType: "none",
  prepaidDiscountValue: 0,
  prepaidDiscountMax: null,
};
const s = (over) => ({ ...base, ...over });

describe("delivery charges", () => {
  it("free above the threshold, judged on the goods before discounts; COD adds its fee", () => {
    expect(computeCharges(base, 999, "payu")).toEqual({ shippingFee: 99, codFee: 0 });
    expect(computeCharges(base, 1000, "cod")).toEqual({ shippingFee: 0, codFee: 30 });
  });
});

describe("prepaid discount", () => {
  it("nothing unless switched on", () => {
    expect(computePrepaidDiscount(base, 2000, "payu")).toBe(0);
  });
  it("a flat amount, or a percentage with an optional cap", () => {
    expect(computePrepaidDiscount(s({ prepaidDiscountType: "flat", prepaidDiscountValue: 50 }), 2000, "payu")).toBe(50);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: "percent", prepaidDiscountValue: 5 }), 2000, "payu")).toBe(100);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: "percent", prepaidDiscountValue: 5, prepaidDiscountMax: 75 }), 2000, "payu")).toBe(75);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: "percent", prepaidDiscountValue: 3 }), 999.99, "payu")).toBe(30);
  });
  it("only for paying online, and never more than the goods", () => {
    expect(computePrepaidDiscount(s({ prepaidDiscountType: "flat", prepaidDiscountValue: 50 }), 2000, "cod")).toBe(0);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: "flat", prepaidDiscountValue: 500 }), 300, "payu")).toBe(300);
    expect(computePrepaidDiscount(s({ prepaidDiscountType: "flat", prepaidDiscountValue: 50 }), 0, "payu")).toBe(0);
  });
});

describe("COD advance (partial COD)", () => {
  it("none by default, and never for online orders", () => {
    expect(computeAdvance(base, 5000, "cod", 99)).toBe(0);
    expect(computeAdvance(s({ codAdvanceCoversDelivery: true }), 600, "payu", 99)).toBe(0);
  });
  it("covers delivery: every COD order pays its delivery charge up front", () => {
    const covers = s({ codAdvanceCoversDelivery: true });
    expect(computeAdvance(covers, 600, "cod", 99)).toBe(99);
    expect(computeAdvance(covers, 600, "cod", 0)).toBe(0);
  });
  it("the larger of the high-risk tier and the delivery charge applies", () => {
    const both = s({ codAdvanceCoversDelivery: true, codAdvanceEnabled: true, codAdvanceAbove: 1500, codAdvanceAmount: 49, codAdvanceHighAbove: 5000, codAdvanceHighAmount: 199 });
    expect(computeAdvance(both, 1000, "cod", 99)).toBe(99);
    expect(computeAdvance(both, 2000, "cod", 99)).toBe(99);
    expect(computeAdvance(both, 2000, "cod", 20)).toBe(49);
    expect(computeAdvance(both, 6000, "cod", 99)).toBe(199);
  });
  it("never swallows the whole order", () => {
    expect(computeAdvance(s({ codAdvanceCoversDelivery: true }), 99, "cod", 99)).toBe(0);
    expect(computeAdvance(s({ codAdvanceCoversDelivery: true }), 100, "cod", 99)).toBe(99);
  });
});

describe("computeCheckout - the whole summary", () => {
  const prepaid = s({ prepaidDiscountType: "flat", prepaidDiscountValue: 50, freeShippingAbove: 5000 });

  it("online: goods + shipping - prepaid discount", () => {
    expect(computeCheckout({ settings: prepaid, subtotal: 2000, paymentMethod: "payu" })).toMatchObject({
      subtotal: 2000,
      shippingFee: 99,
      codFee: 0,
      prepaidDiscount: 50,
      total: 2049,
      advance: 0,
    });
  });

  it("COD: no prepaid discount, plus the COD fee (the same order as the server computes: 2,129)", () => {
    expect(computeCheckout({ settings: prepaid, subtotal: 2000, paymentMethod: "cod" })).toMatchObject({ prepaidDiscount: 0, codFee: 30, total: 2129 });
  });

  it("the prepaid discount is worked out after a coupon, on what is left (1,710)", () => {
    const settings = s({ shippingFee: 0, freeShippingAbove: 100, prepaidDiscountType: "percent", prepaidDiscountValue: 5 });
    expect(computeCheckout({ settings, subtotal: 2000, couponDiscount: 200, paymentMethod: "payu" })).toMatchObject({
      discount: 200,
      prepaidDiscount: 90,
      total: 1710,
    });
  });

  it("partial COD: the delivery charge is paid now, the rest on delivery", () => {
    const settings = s({ freeShippingAbove: 5000, codAdvanceCoversDelivery: true });
    expect(computeCheckout({ settings, subtotal: 2000, paymentMethod: "cod" })).toMatchObject({ total: 2129, advance: 99, payOnDelivery: 2030 });
  });

  it("how much more to add for free delivery, only while delivery is charged", () => {
    expect(computeCheckout({ settings: prepaid, subtotal: 4200, paymentMethod: "payu" }).freeShippingGap).toBe(800);
    expect(computeCheckout({ settings: prepaid, subtotal: 5000, paymentMethod: "payu" }).freeShippingGap).toBe(0);
    expect(computeCheckout({ settings: s({ freeShippingAbove: null }), subtotal: 100, paymentMethod: "payu" }).freeShippingGap).toBe(0);
  });

  it("adding a cheap product can earn free delivery (which is what the add-on strip is for)", () => {
    const before = computeCheckout({ settings: prepaid, subtotal: 4950, paymentMethod: "payu" });
    const after = computeCheckout({ settings: prepaid, subtotal: 4950 + 120, paymentMethod: "payu" });
    expect([before.shippingFee, after.shippingFee]).toEqual([99, 0]);
  });

  it("rounds to the paisa like the server (999.99 - 3% = 1,019.49 with 49.50 delivery)", () => {
    const settings = s({ shippingFee: 49.5, freeShippingAbove: 99999, prepaidDiscountType: "percent", prepaidDiscountValue: 3 });
    expect(computeCheckout({ settings, subtotal: 999.99, paymentMethod: "payu" })).toMatchObject({ prepaidDiscount: 30, total: 1019.49 });
  });
});

describe("formatDeliveryWindow", () => {
  it("shows the range, or one day when both ends are the same", () => {
    expect(formatDeliveryWindow("2026-10-22T06:00:00Z", "2026-10-24T06:00:00Z")).toBe("Delivery by 22 Oct – 24 Oct");
    expect(formatDeliveryWindow("2026-10-22T06:00:00Z", "2026-10-22T09:00:00Z")).toBe("Delivery by 22 Oct");
    expect(formatDeliveryWindow(null, null)).toBe("");
  });
});
