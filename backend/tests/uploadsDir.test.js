// UPLOADS_DIR lets the server keep uploaded images outside the deployed app folder, so a
// redeploy (which replaces the app folder) cannot delete them.
const fs = require('fs');
const os = require('os');
const path = require('path');

// Must be set before the app (and its config) is loaded.
const persistent = fs.mkdtempSync(path.join(os.tmpdir(), 'astro-uploads-'));
process.env.UPLOADS_DIR = persistent;

const request = require('supertest');
const sharp = require('sharp');
const app = require('../server');
const config = require('../src/config/env');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const repoUploads = path.join(__dirname, '..', 'uploads');
const bundledProbe = path.join(repoUploads, `__bundled-probe-${process.pid}.txt`);

const adminToken = () => {
  const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
  mockModels.User.findUnique = async ({ where }) => (where.id === admin.id ? admin : null);
  return signAccessToken(admin);
};

afterAll(() => {
  fs.rmSync(persistent, { recursive: true, force: true });
  fs.rmSync(bundledProbe, { force: true });
});

describe('UPLOADS_DIR', () => {
  it('is read from the environment as an absolute path, and the repo folder stays known', () => {
    expect(config.UPLOADS_DIR).toBe(path.resolve(persistent));
    expect(config.BUNDLED_UPLOADS_DIR).toBe(repoUploads);
  });

  it('defaults to the uploads folder inside the app when not set', () => {
    let fresh;
    const saved = process.env.UPLOADS_DIR;
    delete process.env.UPLOADS_DIR;
    jest.isolateModules(() => {
      fresh = require('../src/config/env');
    });
    process.env.UPLOADS_DIR = saved;
    expect(fresh.UPLOADS_DIR).toBe(repoUploads);
  });

  it('serves a file that lives in UPLOADS_DIR', async () => {
    fs.mkdirSync(path.join(persistent, 'products', 'p1'), { recursive: true });
    fs.writeFileSync(path.join(persistent, 'products', 'p1', 'a_full.webp'), 'image-bytes');
    const res = await request(app).get('/uploads/products/p1/a_full.webp');
    expect(res.status).toBe(200);
  });

  it('still serves files committed inside the repo uploads folder', async () => {
    fs.writeFileSync(bundledProbe, 'bundled');
    const res = await request(app).get(`/uploads/${path.basename(bundledProbe)}`);
    expect(res.status).toBe(200);
    expect(res.text).toBe('bundled');
  });

  it('answers 404 for a file that is in neither place', async () => {
    const res = await request(app).get('/uploads/products/nope/missing_full.webp');
    expect(res.status).toBe(404);
  });

  it('writes uploaded product images into UPLOADS_DIR, not the app folder, and deletes them from there', async () => {
    const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#36c' } }).png().toBuffer();
    const productId = 'prod-uploads-1';
    // The product-image controller talks to prisma.product / prisma.productImage directly
    // (not the model shortcuts), so that is what gets faked here.
    mockModels.prisma.product = { findUnique: jest.fn(async () => ({ id: productId })) };
    mockModels.prisma.productImage = {
      count: jest.fn(async () => 0),
      create: jest.fn(async ({ data }) => ({ ...data }))
    };

    const res = await request(app)
      .post(`/api/v1/products/${productId}/images`)
      .set('Authorization', `Bearer ${adminToken()}`)
      .attach('images', png, { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(201);

    const [image] = res.body.data;
    expect(image.imageUrl).toBe(`/uploads/products/${productId}/${image.id}_full.webp`);

    const full = path.join(persistent, 'products', productId, `${image.id}_full.webp`);
    const thumb = path.join(persistent, 'products', productId, `${image.id}_thumb.webp`);
    expect(fs.existsSync(full)).toBe(true);
    expect(fs.existsSync(thumb)).toBe(true);
    expect(fs.existsSync(path.join(repoUploads, 'products', productId))).toBe(false);

    // ...and the same URL the database would hold is served
    expect((await request(app).get(image.imageUrl)).status).toBe(200);

    // deleting the image removes the files from UPLOADS_DIR
    mockModels.prisma.productImage.findFirst = jest.fn(async () => ({ id: image.id, productId, isPrimary: false }));
    mockModels.prisma.productImage.delete = jest.fn(async () => ({}));
    const del = await request(app)
      .delete(`/api/v1/products/${productId}/images/${image.id}`)
      .set('Authorization', `Bearer ${adminToken()}`);
    expect(del.status).toBe(200);
    expect(fs.existsSync(full)).toBe(false);
    expect(fs.existsSync(thumb)).toBe(false);
  });

  it('writes subcategory images into UPLOADS_DIR too', async () => {
    const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#c33' } }).png().toBuffer();
    mockModels.Category.findUnique = jest.fn(async () => ({ id: 'cat-1', isActive: true }));
    mockModels.Subcategory.findUnique = jest.fn(async () => null);
    mockModels.Subcategory.create = jest.fn(async ({ data }) => ({ id: 'sub-1', ...data }));

    const res = await request(app)
      .post('/api/v1/categories/cat-1/subcategories')
      .set('Authorization', `Bearer ${adminToken()}`)
      .field('name', 'Crystal Malas')
      .attach('image', png, { filename: 'mala.png', contentType: 'image/png' });
    expect(res.status).toBe(201);

    const file = path.basename(res.body.data.imageUrl);
    expect(fs.existsSync(path.join(persistent, 'subcategories', file))).toBe(true);
    expect(fs.existsSync(path.join(repoUploads, 'subcategories', file))).toBe(false);
  });
});
