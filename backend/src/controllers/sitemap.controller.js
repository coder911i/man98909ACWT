const { Product, Category, Subcategory } = require('../models');

/**
 * Dynamic sitemap (PRD Phase E).
 *
 * The committed `public/sitemap.xml` was a hand-written list with a hard-coded
 * lastmod — every product added after it was written is invisible to a crawler.
 * This generates it from the database instead, so the file cannot go stale.
 *
 * Only active, visible rows are listed: pointing a crawler at a hidden product
 * wastes crawl budget and, worse, publishes a page the shop meant to hide.
 */

const escapeXml = (value) =>
  String(value).replace(/[<>&"']/g, (ch) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'
  }[ch]));

const day = (date) => new Date(date || Date.now()).toISOString().slice(0, 10);

const buildSitemap = async ({ origin }) => {
  const [products, categories, subcategories] = await Promise.all([
    Product.findMany({
      where: { isActive: true },
      select: { slug: true, id: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 50000
    }),
    Category.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
      orderBy: { name: 'asc' }
    }),
    Subcategory.findMany({
      where: { isActive: true },
      select: { slug: true, categoryId: true, updatedAt: true },
      take: 5000
    })
  ]);

  const urls = [];

  // The fixed pages an owner expects to be indexed. Kept short and explicit
  // rather than derived, because these are the ones that must never disappear.
  const staticPages = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/About', priority: '0.7', changefreq: 'monthly' },
    { path: '/contact', priority: '0.7', changefreq: 'monthly' },
    { path: '/shop', priority: '0.9', changefreq: 'daily' },
    { path: '/consultation', priority: '0.9', changefreq: 'weekly' },
    { path: '/Blog', priority: '0.6', changefreq: 'weekly' },
    { path: '/Faq', priority: '0.5', changefreq: 'monthly' },
    { path: '/Privacy', priority: '0.3', changefreq: 'yearly' },
    { path: '/Terms-Conditions', priority: '0.3', changefreq: 'yearly' },
    { path: '/Shipping-Policy', priority: '0.3', changefreq: 'yearly' },
    { path: '/refund-Policy', priority: '0.3', changefreq: 'yearly' }
  ];

  for (const page of staticPages) {
    urls.push({ loc: `${origin}${page.path}`, priority: page.priority, changefreq: page.changefreq });
  }

  for (const category of categories) {
    urls.push({
      loc: `${origin}/category/${category.slug}`,
      lastmod: day(category.updatedAt),
      priority: '0.8',
      changefreq: 'weekly'
    });
  }

  for (const sub of subcategories) {
    urls.push({
      loc: `${origin}/subcategory/${sub.slug}`,
      lastmod: day(sub.updatedAt),
      priority: '0.6',
      changefreq: 'weekly'
    });
  }

  for (const product of products) {
    urls.push({
      loc: `${origin}/product/${product.slug || product.id}`,
      lastmod: day(product.updatedAt),
      priority: '0.7',
      changefreq: 'weekly'
    });
  }

  const body = urls
    .map((url) => [
      '  <url>',
      `    <loc>${escapeXml(url.loc)}</loc>`,
      url.lastmod ? `    <lastmod>${url.lastmod}</lastmod>` : null,
      url.changefreq ? `    <changefreq>${url.changefreq}</changefreq>` : null,
      url.priority ? `    <priority>${url.priority}</priority>` : null,
      '  </url>'
    ].filter(Boolean).join('\n'))
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
};

/** GET /sitemap.xml */
const getSitemap = async (req, res, next) => {
  try {
    const origin = String(process.env.PUBLIC_SITE_URL || 'https://astrologicalsolutions.in').replace(/\/+$/, '');
    const xml = await buildSitemap({ origin });

    res.set('Content-Type', 'application/xml; charset=utf-8');
    // An hour: fresh enough that a new product appears the same day, cheap enough
    // that a crawler cannot hammer the database.
    res.set('Cache-Control', 'public, max-age=3600');
    return res.status(200).send(xml);
  } catch (error) {
    return next(error);
  }
};

module.exports = { getSitemap, buildSitemap };
