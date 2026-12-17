// Availability rules, in one place.
//
// These mirror the rule StockBadge renders ("0 = out, <=5 = low, else in") so the
// badge and the buy buttons can never disagree. No new business rule is
// introduced: when the stock figure is genuinely unknown the product stays
// purchasable, because blocking a sale on missing data would be inventing a
// rule the catalogue never stated.

export const LOW_STOCK_THRESHOLD = 5;

const hasStockFigure = (quantity) =>
  quantity !== null && quantity !== undefined && quantity !== "" && Number.isFinite(Number(quantity));

/** Units a customer may order. `null` means "no known limit". */
export const availableStock = (quantity) => {
  if (!hasStockFigure(quantity)) return null;
  const count = Number(quantity);
  return count > 0 ? Math.floor(count) : 0;
};

/** A draft/unpublished product is not for sale even if it has stock. */
export const isDraft = (status) => Boolean(status) && status !== "active" && status !== "published";

/** True when the product can be added to a cart. */
export const isPurchasable = (quantity, status) => {
  if (isDraft(status)) return false;

  const stock = availableStock(quantity);
  return stock === null ? true : stock > 0;
};
