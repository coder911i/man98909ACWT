const { MobileNumerologyRule } = require('../models');
const { defaultRules } = require('./mobileNumerology/rules.defaults');
const { buildRuleBook } = require('./mobileNumerology/engine');

const CACHE_MS = 5 * 60 * 1000;
let cached = null;

/**
 * The compiled rule book, cached for a few minutes. Reads the admin-editable
 * table and falls back to the shipped defaults only when the table is empty
 * (e.g. before the seed has run).
 */
const getRuleBook = async () => {
  if (cached && cached.expires > Date.now()) return cached.book;
  const rows = await MobileNumerologyRule.findMany({ where: { isActive: true } });
  const book = buildRuleBook(rows.length ? rows : defaultRules);
  cached = { book, expires: Date.now() + CACHE_MS };
  return book;
};

/** Call after any admin edit so the next analysis sees the change. */
const clearRuleCache = () => {
  cached = null;
};

module.exports = { getRuleBook, clearRuleCache };
