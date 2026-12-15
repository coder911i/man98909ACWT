const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { v4: uuidv4 } = require('uuid');
const { Category, Subcategory, Product, OrderItem } = require('../models');
const { successResponse, errorResponse } = require('../utils/response');
const config = require('../config/env');

const SUBCATEGORY_UPLOADS = path.join(config.UPLOADS_DIR, 'subcategories');

/** Resizes an uploaded subcategory image to WebP and returns its public path. */
const saveSubcategoryImage = async (file) => {
  fs.mkdirSync(SUBCATEGORY_UPLOADS, { recursive: true });
  const filename = `${uuidv4()}.webp`;
  await sharp(file.buffer)
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toFile(path.join(SUBCATEGORY_UPLOADS, filename));
  const cdn = config.CDN_URL ? config.CDN_URL.replace(/\/$/, '') : '';
  return `${cdn}/uploads/subcategories/${filename}`;
};

/** Best-effort removal of a previously stored subcategory image file. */
const removeSubcategoryImage = (imageUrl) => {
  if (!imageUrl) return;
  try {
    const file = path.join(SUBCATEGORY_UPLOADS, path.basename(imageUrl));
    if (fs.existsSync(file)) fs.unlinkSync(file);
  } catch (_) { /* ignore */ }
};

/**
 * Generate a URL-friendly slug from string
 * @param {string} text
 * @returns {string}
 */
const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')          // Replace spaces with -
    .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
    .replace(/\-\-+/g, '-')         // Replace multiple - with single -
    .replace(/^-+/, '')             // Trim - from start
    .replace(/-+$/, '');            // Trim - from end
};

const isAdminRequest = (req) => Boolean(req.user && req.user.role === 'ADMIN');

// Accepts true/false as booleans or the strings sent by form posts.
const parseActive = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === true || value === 'true' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  return undefined;
};

/**
 * Create a new category (Admin Only)
 */
const createCategory = async (req, res, next) => {
  try {
    const { name, slug, description, isActive } = req.body;

    if (!name) {
      return errorResponse(res, 'Please provide category name', 400);
    }

    // Generate slug if not provided, otherwise format the provided one
    const categorySlug = slug ? slugify(slug) : slugify(name);

    if (!categorySlug) {
      return errorResponse(res, 'Failed to generate a valid slug. Please check the name or provide a slug.', 400);
    }

    // Check if category with this slug already exists
    const categoryExists = await Category.findUnique({
      where: { slug: categorySlug }
    });

    if (categoryExists) {
      return errorResponse(res, 'Category with this slug or name already exists', 400);
    }

    // Create Category
    const newCategory = await Category.create({
      data: {
        name,
        slug: categorySlug,
        description: description || null,
        isActive: parseActive(isActive) ?? true
      }
    });

    return successResponse(res, 'Category created successfully', newCategory, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Update a category (Admin Only)
 */
const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, slug, description, isActive } = req.body;

    const category = await Category.findUnique({ where: { id } });
    if (!category) {
      return errorResponse(res, 'Category not found', 404);
    }

    const data = {};

    if (name !== undefined) {
      if (!name) {
        return errorResponse(res, 'Category name cannot be empty', 400);
      }
      data.name = name;
    }

    // Recompute slug if a new slug or name was provided
    if (slug !== undefined || name !== undefined) {
      const nextSlug = slug !== undefined ? slugify(slug) : slugify(name);

      if (!nextSlug) {
        return errorResponse(res, 'Failed to generate a valid slug. Please check the name or provide a slug.', 400);
      }

      if (nextSlug !== category.slug) {
        const slugExists = await Category.findUnique({ where: { slug: nextSlug } });
        if (slugExists) {
          return errorResponse(res, 'Category with this slug or name already exists', 400);
        }
      }

      data.slug = nextSlug;
    }

    if (description !== undefined) {
      data.description = description || null;
    }

    const active = parseActive(isActive);
    if (active !== undefined) {
      data.isActive = active;
    }

    const updatedCategory = await Category.update({
      where: { id },
      data
    });

    return successResponse(res, 'Category updated successfully', updatedCategory);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all categories (Public)
 */
const getCategories = async (req, res, next) => {
  try {
    // The admin panel (admin token) sees everything so hidden items can be
    // un-hidden; the public site never receives hidden categories/subcategories.
    const admin = isAdminRequest(req);
    const categories = await Category.findMany({
      where: admin ? {} : { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        subcategories: admin ? true : { where: { isActive: true } }
      }
    });

    return successResponse(res, 'Categories retrieved successfully', categories);
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new subcategory under a parent category (Admin Only)
 */
const createSubcategory = async (req, res, next) => {
  try {
    const { parentId } = req.params; // This is categoryId
    const { name, slug, description, isActive } = req.body;

    if (!name) {
      return errorResponse(res, 'Please provide subcategory name', 400);
    }

    // Verify parent category exists
    const parentExists = await Category.findUnique({
      where: { id: parentId }
    });
    if (!parentExists) {
      return errorResponse(res, `Parent category with ID ${parentId} not found`, 404);
    }

    // Generate slug
    const subcategorySlug = slug ? slugify(slug) : slugify(name);

    if (!subcategorySlug) {
      return errorResponse(res, 'Failed to generate a valid slug.', 400);
    }

    // Check if subcategory with this slug already exists
    const subcategoryExists = await Subcategory.findUnique({
      where: { slug: subcategorySlug }
    });

    if (subcategoryExists) {
      return errorResponse(res, 'Subcategory with this slug or name already exists', 400);
    }

    const imageUrl = req.file ? await saveSubcategoryImage(req.file) : null;

    // Create Subcategory
    const newSubcategory = await Subcategory.create({
      data: {
        name,
        slug: subcategorySlug,
        description: description || null,
        imageUrl,
        isActive: parseActive(isActive) ?? true,
        categoryId: parentId
      },
      include: {
        category: true
      }
    });

    return successResponse(res, 'Subcategory created successfully', newSubcategory, 201);
  } catch (error) {
    next(error);
  }
};

/**
 * Get all subcategories under a specific parent category (Public)
 */
const getSubcategories = async (req, res, next) => {
  try {
    const { parentId } = req.params;

    // Verify parent category exists
    const parentExists = await Category.findUnique({
      where: { id: parentId }
    });
    if (!parentExists) {
      return errorResponse(res, `Parent category with ID ${parentId} not found`, 404);
    }

    const admin = isAdminRequest(req);
    if (!admin && !parentExists.isActive) {
      return errorResponse(res, `Parent category with ID ${parentId} not found`, 404);
    }

    const subcategories = await Subcategory.findMany({
      where: admin ? { categoryId: parentId } : { categoryId: parentId, isActive: true },
      orderBy: { name: 'asc' }
    });

    return successResponse(res, 'Subcategories retrieved successfully', subcategories);
  } catch (error) {
    next(error);
  }
};

/**
 * Update a subcategory (Admin Only)
 */
const updateSubcategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, slug, description, categoryId, isActive } = req.body;

    const subcategory = await Subcategory.findUnique({ where: { id } });
    if (!subcategory) {
      return errorResponse(res, 'Subcategory not found', 404);
    }

    const data = {};

    // Allow re-parenting the subcategory to a different category
    if (categoryId !== undefined) {
      if (!categoryId) {
        return errorResponse(res, 'categoryId cannot be empty', 400);
      }
      const parentExists = await Category.findUnique({ where: { id: categoryId } });
      if (!parentExists) {
        return errorResponse(res, `Parent category with ID ${categoryId} not found`, 404);
      }
      data.categoryId = categoryId;
    }

    if (name !== undefined) {
      if (!name) {
        return errorResponse(res, 'Subcategory name cannot be empty', 400);
      }
      data.name = name;
    }

    if (slug !== undefined || name !== undefined) {
      const nextSlug = slug !== undefined ? slugify(slug) : slugify(name);

      if (!nextSlug) {
        return errorResponse(res, 'Failed to generate a valid slug. Please check the name or provide a slug.', 400);
      }

      if (nextSlug !== subcategory.slug) {
        const slugExists = await Subcategory.findUnique({ where: { slug: nextSlug } });
        if (slugExists) {
          return errorResponse(res, 'Subcategory with this slug or name already exists', 400);
        }
      }

      data.slug = nextSlug;
    }

    if (description !== undefined) {
      data.description = description || null;
    }

    const active = parseActive(isActive);
    if (active !== undefined) {
      data.isActive = active;
    }

    // A new upload replaces the image; `removeImage=true` clears it.
    if (req.file) {
      data.imageUrl = await saveSubcategoryImage(req.file);
    } else if (parseActive(req.body.removeImage) === true) {
      data.imageUrl = null;
    }

    const updatedSubcategory = await Subcategory.update({
      where: { id },
      data,
      include: { category: true }
    });

    if (data.imageUrl !== undefined && subcategory.imageUrl && subcategory.imageUrl !== data.imageUrl) {
      removeSubcategoryImage(subcategory.imageUrl);
    }

    return successResponse(res, 'Subcategory updated successfully', updatedSubcategory);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a category (Admin Only)
 * Cascades to its subcategories and products at the DB level, so we
 * block the delete if any of those products already have orders placed
 * against them rather than letting the FK constraint throw a raw 500.
 */
const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    const category = await Category.findUnique({ where: { id } });
    if (!category) {
      return errorResponse(res, 'Category not found', 404);
    }

    const productsInCategory = await Product.findMany({
      where: { categoryId: id },
      select: { id: true }
    });

    if (productsInCategory.length > 0) {
      const orderedProduct = await OrderItem.findFirst({
        where: { productId: { in: productsInCategory.map((p) => p.id) } }
      });

      if (orderedProduct) {
        return errorResponse(
          res,
          'Cannot delete category: one or more of its products already have orders placed against them. Remove or reassign those products first.',
          400
        );
      }
    }

    await Category.delete({ where: { id } });

    return successResponse(res, 'Category deleted successfully', null, 200);
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a subcategory (Admin Only)
 * Cascades to its products at the DB level, so we block the delete if
 * any of those products already have orders placed against them.
 */
const deleteSubcategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    const subcategory = await Subcategory.findUnique({ where: { id } });
    if (!subcategory) {
      return errorResponse(res, 'Subcategory not found', 404);
    }

    const productsInSubcategory = await Product.findMany({
      where: { subcategoryId: id },
      select: { id: true }
    });

    if (productsInSubcategory.length > 0) {
      const orderedProduct = await OrderItem.findFirst({
        where: { productId: { in: productsInSubcategory.map((p) => p.id) } }
      });

      if (orderedProduct) {
        return errorResponse(
          res,
          'Cannot delete subcategory: one or more of its products already have orders placed against them. Remove or reassign those products first.',
          400
        );
      }
    }

    await Subcategory.delete({ where: { id } });
    removeSubcategoryImage(subcategory.imageUrl);

    return successResponse(res, 'Subcategory deleted successfully', null, 200);
  } catch (error) {
    next(error);
  }
};

/**
 * Names/slugs of everything the admin has hidden (Public).
 *
 * The storefront menu, footer and home sections are partly hard-coded, so
 * they need to know *what is hidden* to drop it. Only slug/name are exposed,
 * nothing about the products inside. A subcategory also counts as hidden when
 * its parent category is.
 */
const getHiddenList = async (req, res, next) => {
  try {
    const [hiddenCategories, hiddenSubcategories] = await Promise.all([
      Category.findMany({ where: { isActive: false }, select: { slug: true, name: true } }),
      Subcategory.findMany({
        where: { OR: [{ isActive: false }, { category: { isActive: false } }] },
        select: { slug: true, name: true, category: { select: { slug: true } } }
      })
    ]);

    return successResponse(res, 'Hidden list retrieved successfully', {
      categories: hiddenCategories,
      subcategories: hiddenSubcategories.map((s) => ({ slug: s.slug, name: s.name, categorySlug: s.category.slug }))
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getHiddenList,
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
  createSubcategory,
  getSubcategories,
  updateSubcategory,
  deleteSubcategory
};
