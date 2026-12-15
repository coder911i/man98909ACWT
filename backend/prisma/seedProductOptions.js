/**
 * Adds the standard option groups (style / metal / design, ring size, lab certificate) to the
 * rudraksha and gemstone products that used to get them from the product page.
 *
 *   node prisma/seedProductOptions.js            # DRY RUN: only prints what would be added
 *   node prisma/seedProductOptions.js --apply    # creates the missing groups
 *
 * Safe to re-run: a product that already has a group with the same name is left alone, so
 * options the admin has edited are never overwritten. Products that match neither kind are
 * not touched.
 */
require('dotenv').config();
const { standardGroups, kindOfProduct } = require('../src/services/productOptions/standardOptions');

/**
 * Pure planning step. `products` carry `name`, `category`, `subcategory` and `optionGroups`
 * (just their names). Returns what to create per product.
 */
const planSeed = (products) =>
  products
    .map((product) => {
      const kind = kindOfProduct(product);
      if (!kind) return null;
      const have = new Set((product.optionGroups || []).map((g) => g.name.trim().toLowerCase()));
      const groups = standardGroups(kind).filter((g) => !have.has(g.name.toLowerCase()));
      return groups.length ? { productId: product.id, name: product.name, kind, groups } : null;
    })
    .filter(Boolean);

/**
 * Creates each product's groups in ONE transaction, so a failure can never leave a product with
 * only some of its groups (for example a ring without its size).
 */
const applyPlan = async (prisma, plan) => {
  for (const entry of plan) {
    // eslint-disable-next-line no-await-in-loop
    await prisma.$transaction(
      entry.groups.map((group) => {
        const { choices, ...fields } = group;
        return prisma.productOptionGroup.create({
          data: { ...fields, productId: entry.productId, choices: { create: choices } }
        });
      })
    );
  }
};

/**
 * True when the generated Prisma client knows the "show only when" columns. If it does not,
 * `npx prisma generate` has not been run since the schema changed.
 */
const clientKnowsConditions = (Prisma) => {
  const model = Prisma && Prisma.dmmf && Prisma.dmmf.datamodel.models.find((m) => m.name === 'ProductOptionGroup');
  return Boolean(model && model.fields.some((f) => f.name === 'showWhenGroup') && model.fields.some((f) => f.name === 'showWhenPath'));
};

const summarise = (plan) => {
  const lines = plan.map((e) => `  ${e.kind.padEnd(9)} ${e.name}  +${e.groups.map((g) => `${g.name} (${g.choices.length})`).join(', ')}`);
  return [...lines, `${plan.length} product(s), ${plan.reduce((n, e) => n + e.groups.length, 0)} group(s)`].join('\n');
};

if (require.main === module) {
  const { PrismaClient, Prisma } = require('@prisma/client');
  if (!clientKnowsConditions(Prisma)) {
    console.error(
      [
        'The Prisma client is out of date (it does not know showWhenGroup / showWhenPath).',
        'Stop the backend, run:  npx prisma generate   then run this script again.'
      ].join('\n')
    );
    process.exit(1);
  }
  const prisma = new PrismaClient();
  const apply = process.argv.includes('--apply');

  prisma.product
    .findMany({
      select: {
        id: true,
        name: true,
        category: { select: { name: true } },
        subcategory: { select: { name: true } },
        optionGroups: { select: { name: true } }
      }
    })
    .then(async (products) => {
      const plan = planSeed(products);
      console.log(summarise(plan));
      if (!plan.length) return;
      if (!apply) {
        console.log('\nDry run - nothing was changed. Run again with --apply to create these groups.');
        return;
      }
      await applyPlan(prisma, plan);
      console.log('\nDone.');
    })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { planSeed, applyPlan, clientKnowsConditions };
