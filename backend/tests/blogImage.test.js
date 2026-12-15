const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');
const app = require('../server');
const config = require('../src/config/env');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

// The blog cover image is an uploaded file. There is no "image URL" any more.

const admin = { id: 'ADMIN-1', email: 'admin@example.com', name: 'A', phone: null, role: 'ADMIN' };
const OUTSIDE = 'https://res.cloudinary.com/demo/old-cover.png';

let blogs;
let auth;
let uploadsDir;
let originalUploadsDir;
let png;

beforeAll(async () => {
  originalUploadsDir = config.UPLOADS_DIR;
  uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-images-'));
  config.UPLOADS_DIR = uploadsDir;
  png = await sharp({ create: { width: 2400, height: 900, channels: 3, background: '#c9a227' } }).png().toBuffer();
});
afterAll(() => {
  config.UPLOADS_DIR = originalUploadsDir;
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

beforeEach(() => {
  fs.rmSync(path.join(uploadsDir, 'blogs'), { recursive: true, force: true });
  blogs = [];
  mockModels.User.findUnique = async () => admin;
  auth = { Authorization: `Bearer ${signAccessToken(admin)}` };
  Object.assign(mockModels.Blog, {
    findUnique: async ({ where }) => {
      const found = blogs.find((b) => (where.id ? b.id === where.id : b.slug === where.slug));
      return found ? { ...found } : null;
    },
    create: async ({ data }) => {
      const blog = { id: `b${blogs.length + 1}`, ...data };
      blogs.push(blog);
      return { ...blog };
    },
    update: async ({ where, data }) => ({ ...Object.assign(blogs.find((b) => b.id === where.id), data) }),
    delete: async ({ where }) => {
      blogs = blogs.filter((b) => b.id !== where.id);
    }
  });
});
afterEach(() => jest.restoreAllMocks());

const files = () => {
  const dir = path.join(uploadsDir, 'blogs');
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
};
const onDisk = (url) => path.join(uploadsDir, 'blogs', path.basename(url));

const send = (method, url, fields, file) => {
  const req = request(app)[method](url).set(auth);
  Object.entries(fields).forEach(([k, v]) => req.field(k, v));
  if (file) req.attach('image', file.buffer, { filename: file.name, contentType: file.type });
  return req;
};
const cover = () => ({ buffer: png, name: 'cover.png', type: 'image/png' });
const createBlog = (fields = {}, file = cover()) =>
  send('post', '/api/v1/blogs', { title: 'Rudraksha Guide', content: '<p>Body</p>', ...fields }, file);
const updateBlog = (id, fields, file) => send('put', `/api/v1/blogs/${id}`, fields, file);

describe('creating a blog', () => {
  test('stores the uploaded image as WebP, narrowed but not cropped, and serves it', async () => {
    const res = await createBlog().expect(201);

    const url = res.body.data.image;
    expect(url).toMatch(/^\/uploads\/blogs\/[0-9a-f-]+\.webp$/);
    const meta = await sharp(fs.readFileSync(onDisk(url))).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['webp', 1600, 600]);
  });

  test('keeps Hindi text and HTML intact in a multipart request', async () => {
    const res = await createBlog({ title: 'रुद्राक्ष के लाभ', slug: 'rudraksha-labh', content: '<p>ॐ नमः शिवाय — “text”</p>' }).expect(201);
    expect(res.body.data).toMatchObject({ title: 'रुद्राक्ष के लाभ', content: '<p>ॐ नमः शिवाय — “text”</p>' });
  });

  test('works without an image, and ignores an image address sent as text', async () => {
    const res = await request(app)
      .post('/api/v1/blogs')
      .set(auth)
      .send({ title: 'No cover', content: 'x', image: OUTSIDE })
      .expect(201);
    expect(res.body.data.image).toBeNull();
    const multipart = await createBlog({ title: 'Typed', image: OUTSIDE }, null).expect(201);
    expect(multipart.body.data.image).toBeNull();
  });

  test.each([
    ['a file that only claims to be an image', { buffer: Buffer.from('<?php echo 1;'), name: 'x.png', type: 'image/png' }, 400, 'This file is not a valid image'],
    ['a file type that is not allowed', { buffer: Buffer.from('GIF89a'), name: 'x.gif', type: 'image/gif' }, 400, 'Only JPEG, PNG and WebP images are allowed'],
    ['an image over 5 MB', { buffer: Buffer.alloc(5 * 1024 * 1024 + 1), name: 'big.png', type: 'image/png' }, 413, 'The image must be 5 MB or smaller']
  ])('refuses %s with a clear message and creates nothing', async (_what, file, status, message) => {
    const res = await createBlog({}, file);
    expect(res.status).toBe(status);
    expect(res.body.message).toBe(message);
    expect(blogs).toHaveLength(0);
    expect(files()).toHaveLength(0);
  });

  test('refuses a second file field', async () => {
    const res = await createBlog().attach('other', png, { filename: 'b.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(files()).toHaveLength(0);
  });

  test('leaves no file behind when the post is refused or cannot be saved', async () => {
    await createBlog({ title: '  ' }).expect(400);
    await createBlog().expect(201);
    await createBlog().expect(400); // same slug
    expect(files()).toHaveLength(1);

    mockModels.Blog.create = async () => {
      throw new Error('database down');
    };
    await createBlog({ title: 'Another' }).expect(500);
    expect(files()).toHaveLength(1);
  });

  test('needs an admin before any file is read', async () => {
    await request(app).post('/api/v1/blogs').attach('image', png, { filename: 'a.png', contentType: 'image/png' }).expect(401);
    expect(files()).toHaveLength(0);
  });
});

describe('editing a blog', () => {
  const existing = async () => (await createBlog().expect(201)).body.data;

  test('a new image replaces the old one, and the old file is deleted', async () => {
    const blog = await existing();
    const res = await updateBlog(blog.id, { title: blog.title, slug: blog.slug }, cover()).expect(200);

    expect(res.body.data.image).not.toBe(blog.image);
    expect(files()).toEqual([path.basename(res.body.data.image)]);
  });

  test('saving without a file keeps the image, whatever text "image" says', async () => {
    const blog = await existing();
    await updateBlog(blog.id, { excerpt: 'changed', image: OUTSIDE }).expect(200);
    await request(app).put(`/api/v1/blogs/${blog.id}`).set(auth).send({ image: '' }).expect(200);

    expect(blogs[0].image).toBe(blog.image);
    expect(fs.existsSync(onDisk(blog.image))).toBe(true);
  });

  test('removeImage clears it and deletes the file', async () => {
    const blog = await existing();
    const res = await updateBlog(blog.id, { removeImage: 'true' }).expect(200);
    expect(res.body.data.image).toBeNull();
    expect(files()).toHaveLength(0);
  });

  test('an older blog with an outside address keeps it until it is replaced or removed', async () => {
    blogs = [{ id: 'old', slug: 'old', title: 'Old', content: 'x', image: OUTSIDE }];
    await updateBlog('old', { excerpt: 'e' }).expect(200);
    expect(blogs[0].image).toBe(OUTSIDE);

    const res = await updateBlog('old', { excerpt: 'e' }, cover()).expect(200);
    expect(res.body.data.image).toMatch(/^\/uploads\/blogs\//);
  });

  test('keeps the old image and drops the new file if saving fails', async () => {
    const blog = await existing();
    mockModels.Blog.update = async () => {
      throw new Error('database down');
    };
    await updateBlog(blog.id, { excerpt: 'e' }, cover()).expect(500);
    expect(files()).toEqual([path.basename(blog.image)]);
  });
});

describe('deleting a blog', () => {
  test('deletes its uploaded image', async () => {
    const blog = (await createBlog().expect(201)).body.data;
    await request(app).delete(`/api/v1/blogs/${blog.id}`).set(auth).expect(200);
    expect(files()).toHaveLength(0);
  });

  test.each([
    OUTSIDE,
    'https://elsewhere.example/uploads/blogs/keep.webp',
    '/uploads/blogs/../keep.webp',
    '/uploads/products/keep.webp'
  ])('never deletes a file for the address %s', async (image) => {
    const keep = [path.join(uploadsDir, 'keep.webp'), path.join(uploadsDir, 'blogs', 'keep.webp'), path.join(uploadsDir, 'products', 'keep.webp')];
    keep.forEach((file) => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, 'x');
    });
    blogs = [{ id: 'old', slug: 'old', title: 'Old', content: 'x', image }];

    await request(app).delete('/api/v1/blogs/old').set(auth).expect(200);

    keep.forEach((file) => expect(fs.existsSync(file)).toBe(true));
  });
});
