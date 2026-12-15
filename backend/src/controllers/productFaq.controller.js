const { prisma, Product, ProductFaq } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const { isAdminRequest, isProductHidden } = require('./product.controller');

const MAX_FAQS = 50;
const MAX_QUESTION = 300;
const MAX_ANSWER = 5000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const publicView = { id: true, question: true, answer: true };

/** The product by id or slug (the storefront URL carries either), with what the visibility rule needs. */
const findProduct = (idOrSlug) =>
  Product.findUnique({
    where: UUID.test(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug },
    include: { category: true, subcategory: true }
  });

/**
 * Validates the list the admin sent. Rows that are completely blank are
 * dropped (a half-filled "add" row left at the bottom is not an error);
 * a row with only a question or only an answer is rejected.
 * Returns `{ error }` or `{ items: [{ question, answer }] }`.
 */
const normaliseFaqs = (raw) => {
  if (!Array.isArray(raw)) return { error: 'faqs must be a list of { question, answer }' };

  const items = [];
  for (let i = 0; i < raw.length; i += 1) {
    const row = raw[i];
    if (row === null || typeof row !== 'object' || Array.isArray(row)) {
      return { error: `FAQ ${i + 1} must be an object with a question and an answer` };
    }
    const question = String(row.question ?? '').trim();
    const answer = String(row.answer ?? '').trim();
    if (!question && !answer) continue;
    if (!question) return { error: `FAQ ${i + 1} is missing its question` };
    if (!answer) return { error: `FAQ ${i + 1} is missing its answer` };
    if (question.length > MAX_QUESTION) return { error: `FAQ ${i + 1}: the question can be at most ${MAX_QUESTION} characters` };
    if (answer.length > MAX_ANSWER) return { error: `FAQ ${i + 1}: the answer can be at most ${MAX_ANSWER} characters` };
    items.push({ question, answer });
  }
  if (items.length > MAX_FAQS) return { error: `A product can have at most ${MAX_FAQS} FAQs` };
  return { items };
};

/**
 * A product's FAQs (Public)
 */
const getFaqs = async (req, res, next) => {
  try {
    const product = await findProduct(req.params.productId);
    if (!product || (!isAdminRequest(req) && isProductHidden(product))) {
      return errorResponse(res, 'Product not found', 404);
    }

    const faqs = await ProductFaq.findMany({
      where: { productId: product.id },
      orderBy: { displayOrder: 'asc' },
      select: publicView
    });
    return successResponse(res, 'FAQs retrieved successfully', faqs);
  } catch (error) {
    return next(error);
  }
};

/**
 * Replace a product's FAQ list (Admin Only). The order of the array is the
 * display order; an empty array removes every FAQ. Delete + insert run in one
 * transaction, so a failure leaves the previous list untouched.
 */
const replaceFaqs = async (req, res, next) => {
  try {
    const product = await findProduct(req.params.productId);
    if (!product) return errorResponse(res, 'Product not found', 404);

    const { items, error } = normaliseFaqs((req.body || {}).faqs);
    if (error) return errorResponse(res, error, 400);

    const operations = [ProductFaq.deleteMany({ where: { productId: product.id } })];
    if (items.length) {
      operations.push(
        ProductFaq.createMany({
          data: items.map((item, index) => ({ productId: product.id, question: item.question, answer: item.answer, displayOrder: index }))
        })
      );
    }
    await prisma.$transaction(operations);

    const faqs = await ProductFaq.findMany({
      where: { productId: product.id },
      orderBy: { displayOrder: 'asc' },
      select: publicView
    });
    return successResponse(res, 'FAQs saved successfully', faqs);
  } catch (error) {
    return next(error);
  }
};

module.exports = { getFaqs, replaceFaqs, normaliseFaqs };
