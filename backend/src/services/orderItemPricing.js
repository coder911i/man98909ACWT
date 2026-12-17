/**
 * Prices ONE order line from the real product and option rows, never from anything
 * the client says about money. Used by the order itself and by the coupon preview, so
 * the discount shown before paying is worked out on exactly the amount that is charged.
 *
 * Option groups may carry a condition (`showWhenGroup` + `showWhenPath`): the group applies
 * only when the selected choice of the group with that name is that path, or sits under it
 * ("Ring" matches "Ring › Silver › RD1"). A group that does not apply can have nothing
 * selected and is never required.
 */

// Separator between the steps of a choice label / group name ("Ring › Silver › RD1").
const PATH_SEPARATOR = ' › ';

class ItemPricingError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ItemPricingError';
    this.statusCode = statusCode;
  }
}

const norm = (text) => String(text ?? '').trim().toLowerCase();

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** True when `label` is `path` itself or a deeper step of it. An empty path matches any label. */
const isUnderPath = (label, path) => {
  const wanted = norm(path);
  if (!wanted) return true;
  const have = norm(label);
  return have === wanted || have.startsWith(`${wanted}${PATH_SEPARATOR}`);
};

/**
 * Ids of the groups that apply for this selection. A conditional group applies once a
 * group that itself applies has the matching choice selected, so chains work (A -> B -> C).
 */
const activeGroupIds = (groups, selectedChoiceIds) => {
  const selected = new Set(selectedChoiceIds);
  const active = new Set(groups.filter((g) => !g.showWhenGroup).map((g) => g.id));

  let changed = true;
  while (changed) {
    changed = false;
    for (const group of groups) {
      if (active.has(group.id)) continue;
      const applies = groups.some(
        (parent) =>
          parent.id !== group.id &&
          active.has(parent.id) &&
          norm(parent.name) === norm(group.showWhenGroup) &&
          parent.choices.some((choice) => selected.has(choice.id) && isUnderPath(choice.label, group.showWhenPath))
      );
      if (applies) {
        active.add(group.id);
        changed = true;
      }
    }
  }
  return active;
};

/**
 * @param {object} product  the Product row
 * @param {number} quantity whole number >= 1
 * @param {string[]} selectedChoiceIds ids the buyer picked
 * @param {object[]} productGroups this product's option groups, each with `choices`
 * @param {{enforceRequired?: boolean}} [options] a coupon preview passes `enforceRequired: false`,
 *        because the buyer may check a coupon before choosing every option; the order itself always enforces
 * @returns {{ unitPrice:number, lineTotal:number, selectedChoices:object[] }}
 *          each selected choice carries its `group`
 */
const priceItem = (product, quantity, selectedChoiceIds = [], productGroups = [], { enforceRequired = true } = {}) => {
  if (!Array.isArray(selectedChoiceIds)) {
    throw new ItemPricingError('selectedChoiceIds must be a list of option choice ids');
  }
  // The same choice sent twice is one choice, not two charges.
  const chosenIds = [...new Set(selectedChoiceIds.map(String))];

  const choiceById = new Map(
    productGroups.flatMap((group) => group.choices.map((choice) => [choice.id, { ...choice, group }]))
  );

  const selectedChoices = chosenIds.map((choiceId) => {
    const choice = choiceById.get(choiceId);
    if (!choice) {
      throw new ItemPricingError(`Choice with ID ${choiceId} does not belong to product '${product.name}'`);
    }
    return choice;
  });

  const active = activeGroupIds(productGroups, chosenIds);

  for (const choice of selectedChoices) {
    if (!active.has(choice.group.id)) {
      throw new ItemPricingError(
        `'${choice.label}' (${choice.group.name}) is not available with your other selections for product '${product.name}'`
      );
    }
  }

  const selectedByGroup = new Map();
  for (const choice of selectedChoices) {
    const list = selectedByGroup.get(choice.group.id) || [];
    list.push(choice);
    selectedByGroup.set(choice.group.id, list);
  }

  for (const group of productGroups) {
    if (!active.has(group.id)) continue;
    const picked = selectedByGroup.get(group.id) || [];
    if (enforceRequired && group.isRequired && picked.length === 0) {
      throw new ItemPricingError(`'${group.name}' is required for product '${product.name}'`);
    }
    if (group.selectionType === 'single' && picked.length > 1) {
      throw new ItemPricingError(`Only one choice may be selected for '${group.name}' on product '${product.name}'`);
    }
  }

  // PRD H6.5: a variant may carry an absolute price instead of a delta on the
  // parent. When it does, that price IS the line price — the parent's price is the
  // "from" figure for the cheapest variant, not a base to add to.
  //
  // If more than one selected choice carries an absolute price the configuration is
  // ambiguous, so the highest wins: under-charging a customer is a mistake the shop
  // cannot take back, over-charging is one it can refund.
  const absolutePrices = selectedChoices
    .map((choice) => choice.price)
    .filter((price) => price !== null && price !== undefined && Number.isFinite(Number(price)))
    .map(Number);

  const optionsPriceDelta = selectedChoices.reduce((sum, choice) => sum + Number(choice.priceDelta), 0);
  const basePrice = absolutePrices.length ? Math.max(...absolutePrices) : Number(product.price);
  const unitPrice = round2(basePrice + optionsPriceDelta);
  const lineTotal = round2(unitPrice * quantity);
  return { unitPrice, lineTotal, selectedChoices };
};

module.exports = { PATH_SEPARATOR, ItemPricingError, round2, isUnderPath, activeGroupIds, priceItem };
