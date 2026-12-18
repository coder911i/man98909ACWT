import { availableStock, isDraft, isPurchasable, LOW_STOCK_THRESHOLD } from "./availability";

describe("availableStock", () => {
  it("returns the real figure for a known count", () => {
    expect(availableStock(12)).toBe(12);
    expect(availableStock("7")).toBe(7);
    expect(availableStock(3.9)).toBe(3);
  });

  it("treats zero and negative as nothing available", () => {
    expect(availableStock(0)).toBe(0);
    expect(availableStock(-4)).toBe(0);
  });

  it("returns null when the catalogue never stated a figure", () => {
    // Blocking a sale on missing data would invent a rule.
    expect(availableStock(undefined)).toBeNull();
    expect(availableStock(null)).toBeNull();
    expect(availableStock("")).toBeNull();
    expect(availableStock("abc")).toBeNull();
  });
});

describe("isDraft", () => {
  it("knows which statuses are sellable", () => {
    expect(isDraft("active")).toBe(false);
    expect(isDraft("published")).toBe(false);
    expect(isDraft("draft")).toBe(true);
    expect(isDraft("archived")).toBe(true);
    expect(isDraft(undefined)).toBe(false);
  });
});

describe("isPurchasable", () => {
  it("blocks an out-of-stock product", () => {
    expect(isPurchasable(0, "active")).toBe(false);
  });

  it("blocks a draft even when it has stock", () => {
    expect(isPurchasable(50, "draft")).toBe(false);
  });

  it("allows a product with stock", () => {
    expect(isPurchasable(1, "active")).toBe(true);
    expect(isPurchasable(LOW_STOCK_THRESHOLD, "active")).toBe(true);
  });

  it("allows the purchase when stock is simply unknown", () => {
    expect(isPurchasable(undefined, "active")).toBe(true);
  });
});
