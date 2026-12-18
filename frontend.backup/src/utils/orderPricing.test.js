import { buildCheckoutSummary, lineSubtotal, payableAfterDiscount, safeQuantity } from "./orderPricing";

describe("lineSubtotal - the price follows the quantity", () => {
  it("multiplies one piece by the quantity", () => {
    expect(lineSubtotal(2344.99, 1)).toBe(2344.99);
    expect(lineSubtotal(2344.99, 2)).toBe(4689.98); // the case from the bug report
    expect(lineSubtotal(2344.99, 3)).toBe(7034.97);
    expect(lineSubtotal(500, 10)).toBe(5000);
  });

  it("does not drift on floating-point prices", () => {
    // plain 0.1 * 3 is 0.30000000000000004 and 2344.99 * 3 is 7034.969999999999
    expect(lineSubtotal(0.1, 3)).toBe(0.3);
    expect(lineSubtotal(19.99, 7)).toBe(139.93);
    expect(lineSubtotal(1234.56, 9)).toBe(11111.04);
  });

  it("treats a missing, zero, negative or fractional quantity as 1, and a missing price as 0", () => {
    [undefined, null, 0, -2, 1.5, "3", NaN].forEach((q) => expect(safeQuantity(q)).toBe(1));
    expect(lineSubtotal(100, 0)).toBe(100);
    expect(lineSubtotal(undefined, 4)).toBe(0);
    expect(lineSubtotal("250", 2)).toBe(500);
  });
});

describe("payableAfterDiscount", () => {
  it("takes the coupon off the whole line and never goes below zero", () => {
    expect(payableAfterDiscount(4689.98, 234.5)).toBe(4455.48);
    expect(payableAfterDiscount(100, 100)).toBe(0);
    expect(payableAfterDiscount(100, 250)).toBe(0);
    expect(payableAfterDiscount(100, undefined)).toBe(100);
  });
});

describe("buildCheckoutSummary - what the product page hands to checkout", () => {
  const base = { title: "1 Mukhi", image: "x.jpg", optionsLabel: "", unitPrice: 2344.99 };

  it("quantity 1: the subtotal is one piece", () => {
    const s = buildCheckoutSummary({ ...base, quantity: 1 });
    expect(s).toMatchObject({ quantity: 1, unitPrice: 2344.99, subtotal: 2344.99, discount: 0, total: 2344.99 });
  });

  it("quantity 2: subtotal and total double, the unit price stays one piece", () => {
    const s = buildCheckoutSummary({ ...base, quantity: 2 });
    expect(s).toMatchObject({ quantity: 2, unitPrice: 2344.99, subtotal: 4689.98, total: 4689.98 });
  });

  it("a coupon comes off the multiplied amount", () => {
    const s = buildCheckoutSummary({ ...base, quantity: 3, discount: 351.75, couponCode: "WELCOME5" });
    expect(s).toMatchObject({ subtotal: 7034.97, discount: 351.75, total: 6683.22, couponCode: "WELCOME5" });
  });

  it("keeps the details the checkout page shows", () => {
    const s = buildCheckoutSummary({ ...base, optionsLabel: "pendant • Silver", quantity: 2 });
    expect([s.title, s.image, s.optionsLabel]).toEqual(["1 Mukhi", "x.jpg", "pendant • Silver"]);
  });
});
