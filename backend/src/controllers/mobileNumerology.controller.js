const { MobileNumerologyRule, MobileNumerologyReport } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const { getRuleBook, clearRuleCache } = require('../services/mobileNumerology.service');
const { TYPES } = require('../services/mobileNumerology/rules.defaults');
const { analyzeMobile, analyzePin, NumerologyInputError } = require('../services/mobileNumerology/engine');

const RATINGS = ['excellent', 'good', 'mixed', 'caution', 'avoid'];
const GRID_TYPES = [
  TYPES.GRID_CONJUNCTION,
  TYPES.GRID_TRIANGLE,
  TYPES.GRID_PLANE,
  TYPES.GRID_DIAGONAL,
  TYPES.GRID_LSHAPE
];

const isDigitList = (v) => Array.isArray(v) && v.every((d) => Number.isInteger(d) && d >= 1 && d <= 9);

/** Type-specific shape check of `data`, so a bad admin edit can't break the engine. */
const validateData = (type, data) => {
  const d = data || {};
  switch (type) {
    case TYPES.LUCKY_MATRIX:
      return isDigitList(d.lucky) && isDigitList(d.unlucky || [])
        ? null
        : 'data.lucky / data.unlucky must be lists of digits 1-9';
    case TYPES.COMPOUND:
      return Number.isInteger(d.total) && ['good', 'bad'].includes(d.verdict)
        ? null
        : "data needs an integer 'total' and verdict 'good' or 'bad'";
    case TYPES.PAIR:
      return Array.isArray(d.pairs) && d.pairs.length && d.pairs.every((p) => /^[1-9]{2}$/.test(p) && p[0] !== p[1])
        ? null
        : "data.pairs must be a list of two-digit strings with different digits, e.g. ['13','31']";
    case TYPES.PROFESSION:
      return Array.isArray(d.tokens) && d.tokens.every((t) => /^(\d|p\d{2}|s\d{2,4})$/.test(t))
        ? null
        : "data.tokens entries look like '7', 'p19' (pair) or 's319' (all digits)";
    case TYPES.DIRECTION:
      return typeof d.direction === 'string' && d.direction.trim() ? null : 'data.direction is required';
    case TYPES.PIN_ENEMY:
      return Array.isArray(d.enemy) && d.enemy.every((n) => Number.isInteger(n) && n >= 1 && n <= 9)
        ? null
        : 'data.enemy must be a list of digits 1-9';
    default:
      if (GRID_TYPES.includes(type)) {
        const want = type === TYPES.GRID_CONJUNCTION ? 2 : 3;
        return isDigitList(d.cells) && d.cells.length === want ? null : `data.cells must be ${want} digits 1-9`;
      }
      return null;
  }
};

const handleError = (error, res, next) => {
  if (error instanceof NumerologyInputError) return errorResponse(res, error.message, 400);
  return next(error);
};

// ------------------------------------------------------------------ customer
const options = async (req, res, next) => {
  try {
    const book = await getRuleBook();
    const professions = [...book.professions.values()].map((p) => ({ key: p.key, title: p.title }));
    return successResponse(res, 'Numerology options retrieved successfully', { professions });
  } catch (error) {
    return next(error);
  }
};

const analyzeMobileNumber = async (req, res, next) => {
  try {
    const book = await getRuleBook();
    const result = analyzeMobile(req.body || {}, book);

    // The report row is a lead log; losing it must never lose the customer's result.
    let reportId = null;
    try {
      const saved = await MobileNumerologyReport.create({
        data: {
          userId: req.user.id,
          mobile: result.input.mobile,
          dob: result.input.dob,
          profession: result.input.profession,
          verdict: result.verdict,
          score: result.score,
          birthNumber: result.profile ? result.profile.birthNumber : null,
          destinyNumber: result.profile ? result.profile.destinyNumber : null,
          total: result.total.total,
          result
        }
      });
      reportId = saved.id;
    } catch (saveError) {
      console.error('[Numerology Controller]: report save failed:', saveError.message);
    }

    return successResponse(res, 'Mobile number analysed successfully', { reportId, ...result });
  } catch (error) {
    return handleError(error, res, next);
  }
};

/** PIN analysis is never persisted - a PIN is a secret. */
const analyzePinCode = async (req, res, next) => {
  try {
    const book = await getRuleBook();
    return successResponse(res, 'PIN analysed successfully', analyzePin(req.body || {}, book));
  } catch (error) {
    return handleError(error, res, next);
  }
};

const myReports = async (req, res, next) => {
  try {
    const items = await MobileNumerologyReport.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, mobile: true, dob: true, verdict: true, score: true, total: true, createdAt: true }
    });
    return successResponse(res, 'Reports retrieved successfully', items);
  } catch (error) {
    return next(error);
  }
};

const getMyReport = async (req, res, next) => {
  try {
    const report = await MobileNumerologyReport.findFirst({ where: { id: req.params.id, userId: req.user.id } });
    if (!report) return errorResponse(res, 'Report not found', 404);
    return successResponse(res, 'Report retrieved successfully', report);
  } catch (error) {
    return next(error);
  }
};

// --------------------------------------------------------------------- admin
const buildRuleData = (body, partial) => {
  const data = {};
  const need = (field) => !partial || body[field] !== undefined;

  if (need('type')) {
    if (!Object.values(TYPES).includes(body.type)) {
      return { error: `type must be one of ${Object.values(TYPES).join(', ')}` };
    }
    data.type = body.type;
  }
  if (need('key')) {
    const key = String(body.key || '').trim();
    if (!key || key.length > 60) return { error: 'key is required (max 60 characters)' };
    data.key = key;
  }
  if (need('title')) {
    const title = String(body.title || '').trim();
    if (!title || title.length > 200) return { error: 'title is required (max 200 characters)' };
    data.title = title;
  }
  if (need('rating')) {
    if (!RATINGS.includes(body.rating)) return { error: `rating must be one of ${RATINGS.join(', ')}` };
    data.rating = body.rating;
  }
  if (need('summary')) {
    const summary = String(body.summary || '').trim();
    if (!summary) return { error: 'summary is required' };
    data.summary = summary;
  }
  if (body.data !== undefined) data.data = body.data;
  if (body.isActive !== undefined) data.isActive = body.isActive === true || body.isActive === 'true';
  if (body.sortOrder !== undefined) {
    const n = parseInt(body.sortOrder, 10);
    data.sortOrder = Number.isFinite(n) ? n : 0;
  }
  return { data };
};

const adminListRules = async (req, res, next) => {
  try {
    const where = req.query.type ? { type: String(req.query.type) } : {};
    const items = await MobileNumerologyRule.findMany({ where, orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }] });
    return successResponse(res, 'Rules retrieved successfully', items);
  } catch (error) {
    return next(error);
  }
};

const adminCreateRule = async (req, res, next) => {
  try {
    const { data, error } = buildRuleData(req.body || {}, false);
    if (error) return errorResponse(res, error, 400);
    const dataError = validateData(data.type, data.data);
    if (dataError) return errorResponse(res, dataError, 400);
    const clash = await MobileNumerologyRule.findUnique({ where: { type_key: { type: data.type, key: data.key } } });
    if (clash) return errorResponse(res, `A ${data.type} rule with key '${data.key}' already exists`, 409);
    const created = await MobileNumerologyRule.create({ data });
    clearRuleCache();
    return successResponse(res, 'Rule created successfully', created, 201);
  } catch (error) {
    return next(error);
  }
};

const adminUpdateRule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await MobileNumerologyRule.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Rule not found', 404);

    const { data, error } = buildRuleData(req.body || {}, true);
    if (error) return errorResponse(res, error, 400);
    const type = data.type || existing.type;
    const dataError = validateData(type, data.data !== undefined ? data.data : existing.data);
    if (dataError) return errorResponse(res, dataError, 400);

    const updated = await MobileNumerologyRule.update({ where: { id }, data });
    clearRuleCache();
    return successResponse(res, 'Rule updated successfully', updated);
  } catch (error) {
    return next(error);
  }
};

const adminDeleteRule = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await MobileNumerologyRule.findUnique({ where: { id } });
    if (!existing) return errorResponse(res, 'Rule not found', 404);
    await MobileNumerologyRule.delete({ where: { id } });
    clearRuleCache();
    return successResponse(res, 'Rule deleted successfully', { deleted: true });
  } catch (error) {
    return next(error);
  }
};

const adminListReports = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);
    const where = req.query.mobile ? { mobile: { contains: String(req.query.mobile).replace(/\D/g, '') } } : {};
    const [items, total] = await Promise.all([
      MobileNumerologyReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          mobile: true,
          dob: true,
          profession: true,
          verdict: true,
          score: true,
          birthNumber: true,
          destinyNumber: true,
          total: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, phone: true } }
        }
      }),
      MobileNumerologyReport.count({ where })
    ]);
    return successResponse(res, 'Reports retrieved successfully', { items, total, page, limit });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  options,
  analyzeMobileNumber,
  analyzePinCode,
  myReports,
  getMyReport,
  adminListRules,
  adminCreateRule,
  adminUpdateRule,
  adminDeleteRule,
  adminListReports
};
