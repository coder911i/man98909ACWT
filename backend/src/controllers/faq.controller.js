const { FaqEntry } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');

const MAX_QUESTION = 300;
const MAX_ANSWER = 5000;

const clean = (value, max) => (value == null ? null : String(value).trim().slice(0, max) || null);

/**
 * Site-wide FAQs (PRD "Banner and Content — FAQs", P1).
 *
 * The FAQ page carried its questions in a frontend constant, so fixing a wording or
 * adding a policy question needed a deploy.
 */
const listPublicFaqs = async (req, res, next) => {
  try {
    const entries = await FaqEntry.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }]
    });

    // Grouped the way the page renders them: { Category: [{ question, answer }] }
    const faqs = {};
    for (const entry of entries) {
      if (!faqs[entry.category]) faqs[entry.category] = [];
      faqs[entry.category].push({ id: entry.id, question: entry.question, answer: entry.answer });
    }

    return successResponse(res, 'FAQs retrieved successfully', { faqs, total: entries.length });
  } catch (error) {
    return next(error);
  }
};

const adminListFaqs = async (req, res, next) => {
  try {
    const entries = await FaqEntry.findMany({
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }]
    });
    return successResponse(res, 'FAQs retrieved successfully', { entries });
  } catch (error) {
    return next(error);
  }
};

const createFaq = async (req, res, next) => {
  try {
    const { category, question, answer, sortOrder, isActive } = req.body;
    const cleanCategory = clean(category, 80);
    const cleanQuestion = clean(question, MAX_QUESTION);
    const cleanAnswer = clean(answer, MAX_ANSWER);

    if (!cleanCategory) return errorResponse(res, 'A FAQ needs a category', 400);
    if (!cleanQuestion) return errorResponse(res, 'A FAQ needs a question', 400);
    if (!cleanAnswer) return errorResponse(res, 'A FAQ needs an answer', 400);

    const entry = await FaqEntry.create({
      data: {
        category: cleanCategory,
        question: cleanQuestion,
        answer: cleanAnswer,
        sortOrder: Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0,
        isActive: isActive === undefined ? true : isActive === true || isActive === 'true'
      }
    });

    return successResponse(res, 'FAQ created', { entry }, 201);
  } catch (error) {
    return next(error);
  }
};

const updateFaq = async (req, res, next) => {
  try {
    const existing = await FaqEntry.findUnique({ where: { id: req.params.id } });
    if (!existing) return errorResponse(res, 'FAQ not found', 404);

    const { category, question, answer, sortOrder, isActive } = req.body;
    const data = {};

    if (category !== undefined) {
      const value = clean(category, 80);
      if (!value) return errorResponse(res, 'A FAQ needs a category', 400);
      data.category = value;
    }
    if (question !== undefined) {
      const value = clean(question, MAX_QUESTION);
      if (!value) return errorResponse(res, 'A FAQ needs a question', 400);
      data.question = value;
    }
    if (answer !== undefined) {
      const value = clean(answer, MAX_ANSWER);
      if (!value) return errorResponse(res, 'A FAQ needs an answer', 400);
      data.answer = value;
    }
    if (sortOrder !== undefined) data.sortOrder = Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0;
    if (isActive !== undefined) data.isActive = isActive === true || isActive === 'true';

    const entry = await FaqEntry.update({ where: { id: existing.id }, data });
    return successResponse(res, 'FAQ updated', { entry });
  } catch (error) {
    return next(error);
  }
};

const deleteFaq = async (req, res, next) => {
  try {
    const existing = await FaqEntry.findUnique({ where: { id: req.params.id } });
    if (!existing) return errorResponse(res, 'FAQ not found', 404);

    await FaqEntry.delete({ where: { id: existing.id } });
    return successResponse(res, 'FAQ deleted', {});
  } catch (error) {
    return next(error);
  }
};

module.exports = { listPublicFaqs, adminListFaqs, createFaq, updateFaq, deleteFaq };
