const { Product, Category, Subcategory } = require('../models');

/**
 * Bulk product import (PRD B3).
 *
 * The export already exists (`exportProductsCsv`); this is its counterpart. Two
 * rules make it safe to hand to a shopkeeper:
 *
 *  1. Dry run by default. Nothing is written unless the caller passes `commit`.
 *     A typo in a spreadsheet should not silently rewrite the catalogue.
 *  2. Rows are matched by SKU, never by name. A name is a label; a SKU is an
 *     identity. Matching on names would merge two products that happen to share
 *     one, and that is unrecoverable.
 *
 * The parser is a small RFC 4180 reader rather than a dependency: the format is
 * fixed by our own export, and a full CSV library brings quoting bugs of its own.
 */

const MAX_ROWS = 2000;

/** RFC 4180: quoted fields, doubled quotes inside them, CRLF or LF. */
const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  const source = String(text || '').replace(/^\uFEFF/, ''); // strip Excel's BOM

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];

    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\r') {
      // handled by the \n branch
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
};

const REQUIRED_HEADERS = ['sku', 'name', 'price'];

const normalizeHeader = (h) => String(h || '').trim().toLowerCase().replace(/\s+/g, '_');

/**
 * Validate and (optionally) apply an import.
 *
 * Returns a per-row report instead of throwing on the first bad row: an admin
 * uploading 400 products needs to see all 400 answers, not the first failure.
 */
const importProducts = async ({ csvText, commit = false, actorId = null } = {}) => {
  const rows = parseCsv(csvText);

  if (rows.length < 2) {
    return { ok: false, error: 'The file has no data rows.', report: [] };
  }
  if (rows.length - 1 > MAX_ROWS) {
    return { ok: false, error: `At most ${MAX_ROWS} rows can be imported at once.`, report: [] };
  }

  const headers = rows[0].map(normalizeHeader);
  const missing = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
  if (missing.length) {
    return {
      ok: false,
      error: `These columns are required: ${missing.join(', ')}`,
      report: []
    };
  }

  const index = (name) => headers.indexOf(name);
  const cell = (row, name) => {
    const i = index(name);
    return i === -1 ? '' : String(row[i] ?? '').trim();
  };

  // Lookups loaded once, not per row.
  const categories = await Category.findMany({ select: { id: true, name: true, slug: true } });
  const subcategories = await Subcategory.findMany({ select: { id: true, name: true, slug: true, categoryId: true } });

  const categoryByName = new Map(categories.map((c) => [String(c.name).toLowerCase(), c]));
  const categoryBySlug = new Map(categories.map((c) => [String(c.slug).toLowerCase(), c]));

  const report = [];
  const seenSkus = new Set();

  for (let r = 1; r < rows.length; r += 1) {
    const row = rows[r];
    const line = r + 1; // 1-based, and the header is line 1
    const sku = cell(row, 'sku');
    const name = cell(row, 'name');
    const priceRaw = cell(row, 'price');

    const errors = [];

    if (!sku) errors.push('SKU is required');
    if (!name) errors.push('Name is required');

    const price = Number(priceRaw);
    if (!priceRaw) errors.push('Price is required');
    else if (!Number.isFinite(price) || price < 0) errors.push('Price must be a number of 0 or more');

    if (sku) {
      if (seenSkus.has(sku.toLowerCase())) errors.push('SKU appears twice in this file');
      seenSkus.add(sku.toLowerCase());
    }

    // Category is optional, but if named it must exist — silently dropping a
    // product into "no category" is how catalogues rot.
    const categoryName = cell(row, 'category');
    const categorySlug = cell(row, 'category_slug');
    let category = null;
    if (categorySlug) category = categoryBySlug.get(categorySlug.toLowerCase()) || null;
    else if (categoryName) category = categoryByName.get(categoryName.toLowerCase()) || null;
    if ((categoryName || categorySlug) && !category) {
      errors.push(`Unknown category: ${categoryName || categorySlug}`);
    }

    const stockRaw = cell(row, 'stock_quantity') || cell(row, 'stock');
    const stockQuantity = stockRaw === '' ? undefined : Number(stockRaw);
    if (stockQuantity !== undefined && (!Number.isInteger(stockQuantity) || stockQuantity < 0)) {
      errors.push('Stock must be a whole number of 0 or more');
    }

    if (errors.length) {
      report.push({ line, sku, name, action: 'error', errors });
      continue;
    }

    const existing = await Product.findUnique({ where: { sku } });

    report.push({
      line,
      sku,
      name,
      action: existing ? 'update' : 'create',
      errors: []
    });

    if (commit) {
      const data = {
        name,
        price,
        ...(category ? { categoryId: category.id } : {}),
        ...(stockQuantity !== undefined ? { stockQuantity } : {})
      };

      if (existing) {
        await Product.update({ where: { sku }, data });
      } else {
        await Product.create({
          data: {
            ...data,
            sku,
            slug: String(sku).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            status: 'active',
            isActive: true
          }
        });
      }
    }
  }

  const summary = report.reduce(
    (acc, r) => {
      acc[r.action] = (acc[r.action] || 0) + 1;
      return acc;
    },
    { create: 0, update: 0, error: 0 }
  );

  return {
    ok: true,
    committed: Boolean(commit),
    actorId,
    summary,
    report
  };
};

module.exports = { importProducts, parseCsv, MAX_ROWS };
