/**
 * Loads the default mobile-numerology rules into `mobile_numerology_rules`.
 *   node prisma/seedMobileNumerology.js            # insert missing rules only
 *   node prisma/seedMobileNumerology.js --reset    # overwrite every default rule
 * Rules an admin added (other keys) are never touched; without --reset, rules
 * an admin edited are left alone too.
 */
require('dotenv').config();
const { defaultRules } = require('../src/services/mobileNumerology/rules.defaults');

// Rule types that were dropped from the engine (6 Oct 2026: hostile pairs and
// 4th aspects removed from the grid reading). Deleted whenever the seed runs.
const RETIRED_TYPES = ['GRID_HOSTILE', 'GRID_ASPECT'];

const seedRules = async (prisma, { reset = false } = {}) => {
  const retired = await prisma.mobileNumerologyRule.deleteMany({ where: { type: { in: RETIRED_TYPES } } });
  const existing = await prisma.mobileNumerologyRule.findMany({ select: { type: true, key: true } });
  const have = new Set(existing.map((r) => `${r.type}:${r.key}`));
  let created = 0;
  let updated = 0;
  for (const rule of defaultRules) {
    const id = `${rule.type}:${rule.key}`;
    if (!have.has(id)) {
      await prisma.mobileNumerologyRule.create({ data: rule });
      created += 1;
    } else if (reset) {
      const { type, key, ...rest } = rule;
      await prisma.mobileNumerologyRule.update({ where: { type_key: { type, key } }, data: rest });
      updated += 1;
    }
  }
  return { created, updated, retired: retired.count, total: defaultRules.length };
};

if (require.main === module) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  seedRules(prisma, { reset: process.argv.includes('--reset') })
    .then((r) => console.log('Mobile numerology rules:', r))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

module.exports = { seedRules };
