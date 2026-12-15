// const { Blog } = require('../models');
// const { successResponse, errorResponse } = require('../utils/response');

// const VALID_STATUSES = ['draft', 'published'];

// /**
//  * Generate a URL-friendly slug from string
//  * @param {string} text
//  * @returns {string}
//  */
// const slugify = (text) => {
//   return text
//     .toString()
//     .toLowerCase()
//     .trim()
//     .replace(/\s+/g, '-')          // Replace spaces with -
//     .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
//     .replace(/\-\-+/g, '-')         // Replace multiple - with single -
//     .replace(/^-+/, '')             // Trim - from start
//     .replace(/-+$/, '');            // Trim - from end
// };

// /**
//  * Create a new blog post (Admin Only)
//  */
// const createBlog = async (req, res, next) => {
//   try {
//     const { title, slug, category, image, excerpt, content, author, status } = req.body;

//     if (!title || !title.trim()) {
//       return errorResponse(res, 'Please provide a blog title', 400);
//     }
//     if (!content || !content.trim()) {
//       return errorResponse(res, 'Please provide blog content', 400);
//     }
//     if (status !== undefined && !VALID_STATUSES.includes(status)) {
//       return errorResponse(res, `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`, 400);
//     }

//     const blogSlug = slug ? slugify(slug) : slugify(title);
//     if (!blogSlug) {
//       return errorResponse(res, 'Failed to generate a valid slug. Please check the title or provide a slug.', 400);
//     }

//     const slugExists = await Blog.findUnique({ where: { slug: blogSlug } });
//     if (slugExists) {
//       return errorResponse(res, 'A blog post with this slug or title already exists', 400);
//     }

//     const blog = await Blog.create({
//       data: {
//         title: title.trim(),
//         slug: blogSlug,
//         category: category || null,
//         image: image || null,
//         excerpt: excerpt || null,
//         content: content.trim(),
//         author: author || null,
//         status: status || 'draft'
//       }
//     });

//     return successResponse(res, 'Blog post created successfully', blog, 201);
//   } catch (error) {
//     next(error);
//   }
// };

// /**
//  * List all blog posts, newest first, with optional status filter and
//  * search, paginated (Admin Only)
//  */
// const getBlogs = async (req, res, next) => {
//   try {
//     const { search, status, page = 1, limit = 10 } = req.query;

//     const parsedPage = parseInt(page, 10);
//     const parsedLimit = parseInt(limit, 10);
//     const skip = (parsedPage - 1) * parsedLimit;

//     const where = {};

//     if (status && status !== 'ALL') {
//       if (!VALID_STATUSES.includes(status)) {
//         return errorResponse(res, `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`, 400);
//       }
//       where.status = status;
//     }

//     if (search) {
//       where.OR = [{ title: { contains: search } }, { category: { contains: search } }];
//     }

//     const [blogs, total] = await Promise.all([
//       Blog.findMany({
//         where,
//         orderBy: { createdAt: 'desc' },
//         skip,
//         take: parsedLimit
//       }),
//       Blog.count({ where })
//     ]);

//     return successResponse(res, 'Blog posts retrieved successfully', {
//       blogs,
//       pagination: {
//         total,
//         page: parsedPage,
//         limit: parsedLimit,
//         pages: Math.ceil(total / parsedLimit)
//       }
//     });
//   } catch (error) {
//     next(error);
//   }
// };

// /**
//  * Get a single blog post by ID (Admin Only)
//  */
// const getBlogById = async (req, res, next) => {
//   try {
//     const { id } = req.params;

//     const blog = await Blog.findUnique({ where: { id } });
//     if (!blog) {
//       return errorResponse(res, 'Blog post not found', 404);
//     }

//     return successResponse(res, 'Blog post retrieved successfully', blog);
//   } catch (error) {
//     next(error);
//   }
// };

// /**
//  * Update a blog post (Admin Only)
//  */
// const updateBlog = async (req, res, next) => {
//   try {
//     const { id } = req.params;
//     const { title, slug, category, image, excerpt, content, author, status } = req.body;

//     const blog = await Blog.findUnique({ where: { id } });
//     if (!blog) {
//       return errorResponse(res, 'Blog post not found', 404);
//     }

//     const data = {};

//     if (title !== undefined) {
//       if (!title.trim()) {
//         return errorResponse(res, 'Blog title cannot be empty', 400);
//       }
//       data.title = title.trim();
//     }

//     if (slug !== undefined || title !== undefined) {
//       const nextSlug = slug !== undefined ? slugify(slug) : slugify(title);
//       if (!nextSlug) {
//         return errorResponse(res, 'Failed to generate a valid slug. Please check the title or provide a slug.', 400);
//       }
//       if (nextSlug !== blog.slug) {
//         const slugExists = await Blog.findUnique({ where: { slug: nextSlug } });
//         if (slugExists) {
//           return errorResponse(res, 'A blog post with this slug or title already exists', 400);
//         }
//       }
//       data.slug = nextSlug;
//     }

//     if (content !== undefined) {
//       if (!content.trim()) {
//         return errorResponse(res, 'Blog content cannot be empty', 400);
//       }
//       data.content = content.trim();
//     }

//     if (status !== undefined) {
//       if (!VALID_STATUSES.includes(status)) {
//         return errorResponse(res, `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`, 400);
//       }
//       data.status = status;
//     }

//     if (category !== undefined) data.category = category || null;
//     if (image !== undefined) data.image = image || null;
//     if (excerpt !== undefined) data.excerpt = excerpt || null;
//     if (author !== undefined) data.author = author || null;

//     const updatedBlog = await Blog.update({ where: { id }, data });

//     return successResponse(res, 'Blog post updated successfully', updatedBlog);
//   } catch (error) {
//     next(error);
//   }
// };

// /**
//  * Delete a blog post (Admin Only)
//  */
// const deleteBlog = async (req, res, next) => {
//   try {
//     const { id } = req.params;

//     const blog = await Blog.findUnique({ where: { id } });
//     if (!blog) {
//       return errorResponse(res, 'Blog post not found', 404);
//     }

//     await Blog.delete({ where: { id } });

//     return successResponse(res, 'Blog post deleted successfully', null, 200);
//   } catch (error) {
//     next(error);
//   }
// };

// module.exports = {
//   createBlog,
//   getBlogs,
//   getBlogById,
//   updateBlog,
//   deleteBlog
// };



const { Blog } = require("../models");
const {
  successResponse,
  errorResponse,
} = require("../utils/response");
const {
  saveBlogImage,
  removeBlogImage,
} = require("../services/blogImageStorage");

const VALID_STATUSES = ["draft", "published"];

// The cover image comes only as an uploaded file ("image"), or is cleared with
// removeImage. A text `image` value in the request is ignored.
const wantsImageRemoved = (body) =>
  body.removeImage === true || body.removeImage === "true";

// ==========================================
// HELPER: CREATE URL-FRIENDLY SLUG
// ==========================================
const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
};

// ==========================================
// CREATE BLOG - ADMIN ONLY
// POST /api/v1/blogs
// ==========================================
const createBlog = async (req, res, next) => {
  try {
    const {
      title,
      slug,
      category,
      excerpt,
      content,
      author,
      status,
    } = req.body;

    if (!title || !title.trim()) {
      return errorResponse(res, "Please provide a blog title", 400);
    }

    if (!content || !content.trim()) {
      return errorResponse(res, "Please provide blog content", 400);
    }

    if (
      status !== undefined &&
      !VALID_STATUSES.includes(status)
    ) {
      return errorResponse(
        res,
        `Invalid status. Allowed values: ${VALID_STATUSES.join(", ")}`,
        400
      );
    }

    const blogSlug = slugify(slug || title);

    if (!blogSlug) {
      return errorResponse(
        res,
        "Please provide a valid blog title or slug",
        400
      );
    }

    const slugExists = await Blog.findUnique({
      where: { slug: blogSlug },
    });

    if (slugExists) {
      return errorResponse(
        res,
        "A blog post with this slug already exists",
        400
      );
    }

    // Saved only after every check, so a refused post leaves no file behind.
    const image = req.file ? await saveBlogImage(req.file) : null;

    let blog;
    try {
      blog = await Blog.create({
        data: {
          title: title.trim(),
          slug: blogSlug,
          category: category || null,
          image,
          excerpt: excerpt || null,
          content: content.trim(),
          author: author || null,
          status: status || "draft",
        },
      });
    } catch (error) {
      await removeBlogImage(image);
      throw error;
    }

    return successResponse(
      res,
      "Blog post created successfully",
      blog,
      201
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// GET BLOG LIST
// GET /api/v1/blogs
//
// Public visitors: published blogs only.
// Admins: published, draft, or ALL.
// ==========================================
const getBlogs = async (req, res, next) => {
  try {
    const {
      search,
      status,
      page = 1,
      limit = 10,
    } = req.query;

    const parsedPage = Math.max(
      1,
      parseInt(page, 10) || 1
    );

    const parsedLimit = Math.min(
      50,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const skip = (parsedPage - 1) * parsedLimit;

    // The public GET / route does not run protect middleware.
    // Only a verified admin request may access drafts or ALL.
    const isAdmin = req.user?.role === "ADMIN";

    let where = isAdmin
      ? {}
      : { status: "published" };

    if (isAdmin && status && status !== "ALL") {
      if (!VALID_STATUSES.includes(status)) {
        return errorResponse(
          res,
          `Invalid status. Allowed values: ${VALID_STATUSES.join(", ")}`,
          400
        );
      }

      where.status = status;
    }

    if (search && search.trim()) {
      where = {
        AND: [
          where,
          {
            OR: [
              { title: { contains: search.trim() } },
              { category: { contains: search.trim() } },
            ],
          },
        ],
      };
    }

    const [blogs, total] = await Promise.all([
      Blog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: parsedLimit,
      }),
      Blog.count({ where }),
    ]);

    return successResponse(
      res,
      "Blog posts retrieved successfully",
      {
        blogs,
        pagination: {
          total,
          page: parsedPage,
          limit: parsedLimit,
          pages: Math.ceil(total / parsedLimit),
        },
      }
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// GET PUBLIC BLOG DETAILS
// GET /api/v1/blogs/public/:id
//
// No login required.
// Published blogs only.
// ==========================================
const getPublicBlogById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findFirst({
      where: {
        id,
        status: "published",
      },
    });

    if (!blog) {
      return errorResponse(
        res,
        "Published blog not found",
        404
      );
    }

    return successResponse(
      res,
      "Blog details retrieved successfully",
      { blog }
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// GET BLOG BY ID - ADMIN ONLY
// GET /api/v1/blogs/:id
// ==========================================
const getBlogById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findUnique({
      where: { id },
    });

    if (!blog) {
      return errorResponse(
        res,
        "Blog post not found",
        404
      );
    }

    return successResponse(
      res,
      "Blog post retrieved successfully",
      blog
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// UPDATE BLOG - ADMIN ONLY
// PUT /api/v1/blogs/:id
// ==========================================
const updateBlog = async (req, res, next) => {
  try {
    const { id } = req.params;

    const {
      title,
      slug,
      category,
      excerpt,
      content,
      author,
      status,
    } = req.body;

    const blog = await Blog.findUnique({
      where: { id },
    });

    if (!blog) {
      return errorResponse(
        res,
        "Blog post not found",
        404
      );
    }

    const data = {};

    if (title !== undefined) {
      if (!title.trim()) {
        return errorResponse(
          res,
          "Blog title cannot be empty",
          400
        );
      }

      data.title = title.trim();
    }

    if (slug !== undefined || title !== undefined) {
      const nextSlug = slugify(
        slug !== undefined ? slug : title
      );

      if (!nextSlug) {
        return errorResponse(
          res,
          "Please provide a valid blog slug",
          400
        );
      }

      if (nextSlug !== blog.slug) {
        const slugExists = await Blog.findUnique({
          where: { slug: nextSlug },
        });

        if (slugExists) {
          return errorResponse(
            res,
            "A blog post with this slug already exists",
            400
          );
        }
      }

      data.slug = nextSlug;
    }

    if (content !== undefined) {
      if (!content.trim()) {
        return errorResponse(
          res,
          "Blog content cannot be empty",
          400
        );
      }

      data.content = content.trim();
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return errorResponse(
          res,
          `Invalid status. Allowed values: ${VALID_STATUSES.join(", ")}`,
          400
        );
      }

      data.status = status;
    }

    if (category !== undefined) {
      data.category = category || null;
    }

    if (excerpt !== undefined) {
      data.excerpt = excerpt || null;
    }

    if (author !== undefined) {
      data.author = author || null;
    }

    if (req.file) {
      data.image = await saveBlogImage(req.file);
    } else if (wantsImageRemoved(req.body)) {
      data.image = null;
    }

    let updatedBlog;
    try {
      updatedBlog = await Blog.update({
        where: { id },
        data,
      });
    } catch (error) {
      await removeBlogImage(data.image);
      throw error;
    }

    // The old file goes only once the blog no longer points at it.
    if (data.image !== undefined && data.image !== blog.image) {
      await removeBlogImage(blog.image);
    }

    return successResponse(
      res,
      "Blog post updated successfully",
      updatedBlog
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// DELETE BLOG - ADMIN ONLY
// DELETE /api/v1/blogs/:id
// ==========================================
const deleteBlog = async (req, res, next) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findUnique({
      where: { id },
    });

    if (!blog) {
      return errorResponse(
        res,
        "Blog post not found",
        404
      );
    }

    await Blog.delete({
      where: { id },
    });
    await removeBlogImage(blog.image);

    return successResponse(
      res,
      "Blog post deleted successfully",
      null,
      200
    );
  } catch (error) {
    next(error);
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================
module.exports = {
  createBlog,
  getBlogs,
  getPublicBlogById,
  getBlogById,
  updateBlog,
  deleteBlog,
};