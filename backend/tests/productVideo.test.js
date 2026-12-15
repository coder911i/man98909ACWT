// One optional video per product, next to its photos: upload / replace / view / delete.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

// Must be set before the app (and its config) is loaded.
const uploads = fs.mkdtempSync(path.join(os.tmpdir(), 'astro-video-'));
process.env.UPLOADS_DIR = uploads;

const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const { detectVideoType, MAX_VIDEO_BYTES } = require('../src/utils/videoFile');
const mockModels = require('./helpers/mockModels');

const PRODUCT = 'prod-video-1';
const URL = `/api/v1/products/${PRODUCT}/video`;

/* ---------- sample files: real container headers followed by filler ---------- */
const ftyp = (brand) =>
  Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from(`ftyp${brand}`, 'latin1'), Buffer.alloc(200, 7)]);
const mp4 = () => ftyp('isom');
const webm = (docType = 'webm') =>
  Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84]), Buffer.from(docType), Buffer.alloc(200, 9)]);

/* ---------- fake database ---------- */
let videos; // Map productId -> row
const missingTable = () => Object.assign(new Error('The table `product_videos` does not exist'), { code: 'P2021' });

const tokenFor = (role) => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return `Bearer ${signAccessToken(user)}`;
};

const send = (buffer, { filename = 'clip.mp4', type = 'video/mp4', token = tokenFor('ADMIN') } = {}) =>
  request(app).post(URL).set('Authorization', token).attach('video', buffer, { filename, contentType: type });

const productFolder = () => path.join(uploads, 'products', PRODUCT);
const storedFiles = () => (fs.existsSync(productFolder()) ? fs.readdirSync(productFolder()) : []);
const tempFiles = () => {
  const dir = path.join(uploads, '.tmp');
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
};

beforeEach(() => {
  videos = new Map();
  fs.rmSync(path.join(uploads, 'products'), { recursive: true, force: true });
  mockModels.prisma.product = {
    findUnique: jest.fn(async ({ where }) => (where.id === PRODUCT ? { id: PRODUCT } : null))
  };
  mockModels.prisma.productVideo = {
    findUnique: jest.fn(async ({ where }) => videos.get(where.productId) || null),
    upsert: jest.fn(async ({ where, create, update }) => {
      const current = videos.get(where.productId);
      const row = current ? { ...current, ...update } : { id: 'vid-1', ...create };
      videos.set(where.productId, row);
      return row;
    }),
    delete: jest.fn(async ({ where }) => {
      videos.delete(where.productId);
      return {};
    })
  };
});

afterAll(() => fs.rmSync(uploads, { recursive: true, force: true }));

describe('detectVideoType', () => {
  it('recognises MP4 and WebM from their first bytes', () => {
    expect(detectVideoType(mp4())).toEqual({ ext: 'mp4', mimeType: 'video/mp4' });
    expect(detectVideoType(ftyp('mp42'))).toEqual({ ext: 'mp4', mimeType: 'video/mp4' });
    expect(detectVideoType(webm())).toEqual({ ext: 'webm', mimeType: 'video/webm' });
  });

  it.each([
    ['QuickTime (.mov)', ftyp('qt  ')],
    ['an HEIC photo', ftyp('heic')],
    ['audio only', ftyp('M4A ')],
    ['Matroska (.mkv)', webm('matroska')],
    ['a PNG', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0])],
    ['plain text', Buffer.from('this is definitely not a video file')],
    ['an empty file', Buffer.alloc(0)]
  ])('rejects %s', (_label, header) => {
    expect(detectVideoType(header)).toBeNull();
  });
});

describe('GET /products/:productId/video', () => {
  it('answers data: null when the product has no video', async () => {
    const res = await request(app).get(URL);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
  });

  it('returns the video without needing to log in', async () => {
    videos.set(PRODUCT, { id: 'vid-1', productId: PRODUCT, videoUrl: '/uploads/products/x/a_video.mp4' });
    const res = await request(app).get(URL);
    expect(res.status).toBe(200);
    expect(res.body.data.videoUrl).toBe('/uploads/products/x/a_video.mp4');
  });

  it('is 404 for a product that does not exist', async () => {
    const res = await request(app).get('/api/v1/products/nope/video');
    expect(res.status).toBe(404);
  });

  it('still answers "no video" before the database table has been created', async () => {
    mockModels.prisma.productVideo.findUnique = jest.fn(async () => {
      throw missingTable();
    });
    const res = await request(app).get(URL);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
  });
});

describe('POST /products/:productId/video', () => {
  it('refuses visitors and ordinary customers, writing nothing to disk', async () => {
    const anonymous = await request(app).post(URL).attach('video', mp4(), { filename: 'a.mp4', contentType: 'video/mp4' });
    expect(anonymous.status).toBe(401);
    expect((await send(mp4(), { token: tokenFor('CUSTOMER') })).status).toBe(403);
    expect(storedFiles()).toEqual([]);
    expect(tempFiles()).toEqual([]);
  });

  it('stores an MP4 in the product folder inside UPLOADS_DIR and records it', async () => {
    const file = mp4();
    const res = await send(file);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ productId: PRODUCT, mimeType: 'video/mp4', sizeBytes: file.length });
    expect(res.body.data.videoUrl).toMatch(new RegExp(`^/uploads/products/${PRODUCT}/[\\w-]+_video\\.mp4$`));
    expect(storedFiles()).toEqual([path.basename(res.body.data.videoUrl)]);
    expect(fs.readFileSync(path.join(productFolder(), storedFiles()[0])).equals(file)).toBe(true);
    expect(tempFiles()).toEqual([]);
  });

  it('serves the stored video as a video, including the byte ranges players use to seek', async () => {
    const { body } = await send(mp4());

    const whole = await request(app).get(body.data.videoUrl);
    expect(whole.status).toBe(200);
    expect(whole.headers['content-type']).toBe('video/mp4');

    const part = await request(app).get(body.data.videoUrl).set('Range', 'bytes=0-9');
    expect(part.status).toBe(206);
    expect(part.headers['content-range']).toMatch(/^bytes 0-9\//);
  });

  it('stores a WebM with the .webm ending', async () => {
    const res = await send(webm(), { filename: 'clip.webm', type: 'video/webm' });
    expect(res.status).toBe(201);
    expect(res.body.data.videoUrl).toMatch(/_video\.webm$/);
    expect(res.body.data.mimeType).toBe('video/webm');
  });

  it('names the file from what it really is, not from the uploaded name or declared type', async () => {
    const res = await send(webm(), { filename: '../../evil.mp4', type: 'video/mp4' });
    expect(res.status).toBe(201);
    expect(res.body.data.videoUrl).toMatch(/_video\.webm$/);
    expect(res.body.data.videoUrl).not.toContain('evil');
  });

  it('keeps only one video per product: a second upload replaces the first and removes its file', async () => {
    const first = await send(mp4());
    const second = await send(webm(), { filename: 'b.webm', type: 'video/webm' });

    expect(second.status).toBe(200);
    expect(second.body.message).toBe('Video replaced successfully');
    expect(videos.size).toBe(1);
    expect(storedFiles()).toEqual([path.basename(second.body.data.videoUrl)]);
    expect((await request(app).get(first.body.data.videoUrl)).status).toBe(404);
  });

  it('refuses other file types with a clear message', async () => {
    const res = await send(Buffer.from('GIF89a'), { filename: 'a.mov', type: 'video/quicktime' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Only MP4 and WebM videos are allowed');
    expect(tempFiles()).toEqual([]);
  });

  it('refuses a file that only claims to be a video, and keeps nothing', async () => {
    const res = await send(Buffer.from('<script>alert(1)</script> not a video at all'));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not a valid MP4 or WebM/);
    expect(storedFiles()).toEqual([]);
    expect(tempFiles()).toEqual([]);
    expect(videos.size).toBe(0);
  });

  it('refuses a video over 50 MB with a clear message, and keeps nothing', async () => {
    const tooBig = Buffer.concat([mp4(), Buffer.alloc(MAX_VIDEO_BYTES)]);
    const res = await send(tooBig);
    expect(res.status).toBe(413);
    expect(res.body.message).toBe('The video must be 50 MB or smaller');
    expect(storedFiles()).toEqual([]);
    expect(tempFiles()).toEqual([]);
  });

  it('refuses two videos in one request', async () => {
    const res = await request(app)
      .post(URL)
      .set('Authorization', tokenFor('ADMIN'))
      .attach('video', mp4(), { filename: 'a.mp4', contentType: 'video/mp4' })
      .attach('video', mp4(), { filename: 'b.mp4', contentType: 'video/mp4' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/only one video/);
    expect(storedFiles()).toEqual([]);
    expect(tempFiles()).toEqual([]);
  });

  it('says so when no file is sent', async () => {
    const res = await request(app).post(URL).set('Authorization', tokenFor('ADMIN'));
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/No video uploaded/);
  });

  it('is 404 for a product that does not exist, and keeps nothing', async () => {
    const res = await request(app)
      .post('/api/v1/products/nope/video')
      .set('Authorization', tokenFor('ADMIN'))
      .attach('video', mp4(), { filename: 'a.mp4', contentType: 'video/mp4' });
    expect(res.status).toBe(404);
    expect(tempFiles()).toEqual([]);
    expect(fs.existsSync(path.join(uploads, 'products', 'nope'))).toBe(false);
  });

  it('keeps the old video when saving the new one fails', async () => {
    const first = await send(mp4());
    mockModels.prisma.productVideo.upsert = jest.fn(async () => {
      throw new Error('database went away');
    });

    const res = await send(webm(), { filename: 'b.webm', type: 'video/webm' });

    expect(res.status).toBe(500);
    expect(storedFiles()).toEqual([path.basename(first.body.data.videoUrl)]);
    expect(tempFiles()).toEqual([]);
  });

  it('explains what to do when the database table has not been created yet', async () => {
    mockModels.prisma.productVideo.findUnique = jest.fn(async () => {
      throw missingTable();
    });
    const res = await send(mp4());
    expect(res.status).toBe(503);
    expect(res.body.message).toMatch(/Run the add_product_videos migration/);
    expect(storedFiles()).toEqual([]);
    expect(tempFiles()).toEqual([]);
  });

  it('keeps nothing when the upload is cancelled part of the way through', async () => {
    const waitUntil = async (condition) => {
      for (let i = 0; i < 100; i += 1) {
        if (condition()) return true;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      return false;
    };
    const server = app.listen(0);
    const boundary = 'cancel-test-boundary';
    const upload = http.request({
      port: server.address().port,
      method: 'POST',
      path: URL,
      headers: {
        Authorization: tokenFor('ADMIN'),
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': 5 * 1024 * 1024
      }
    });
    upload.on('error', () => {}); // destroying our own request is expected to error
    // remember the stream the server writes the upload into, to prove it gets closed
    const opened = [];
    const realCreateWriteStream = fs.createWriteStream;
    const spy = jest.spyOn(fs, 'createWriteStream').mockImplementation((...args) => {
      const stream = realCreateWriteStream(...args);
      opened.push(stream);
      return stream;
    });

    try {
      upload.write(
        `--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="a.mp4"\r\nContent-Type: video/mp4\r\n\r\n`
      );
      upload.write(Buffer.concat([mp4(), Buffer.alloc(200 * 1024)]));

      expect(await waitUntil(() => tempFiles().length === 1)).toBe(true); // it really is half-way
      upload.destroy();

      expect(await waitUntil(() => tempFiles().length === 0)).toBe(true);
      expect(opened).toHaveLength(1);
      expect(await waitUntil(() => opened[0].closed)).toBe(true); // no file handle left open
      expect(storedFiles()).toEqual([]);
      expect(videos.size).toBe(0);
    } finally {
      spy.mockRestore();
      upload.destroy();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('never serves the temporary upload folder', async () => {
    fs.mkdirSync(path.join(uploads, '.tmp'), { recursive: true });
    fs.writeFileSync(path.join(uploads, '.tmp', 'half-received.upload'), 'partial');
    expect((await request(app).get('/uploads/.tmp/half-received.upload')).status).toBe(404);
    expect((await request(app).get('/uploads/%2Etmp/half-received.upload')).status).toBe(404);
    fs.rmSync(path.join(uploads, '.tmp', 'half-received.upload'));
  });
});

describe('DELETE /products/:productId/video', () => {
  const remove = (token = tokenFor('ADMIN')) => request(app).delete(URL).set('Authorization', token);

  it('removes the record and the file, leaving the photos alone', async () => {
    await send(mp4());
    fs.writeFileSync(path.join(productFolder(), 'abc_full.webp'), 'photo');

    const res = await remove();

    expect(res.status).toBe(200);
    expect(videos.size).toBe(0);
    expect(storedFiles()).toEqual(['abc_full.webp']);
  });

  it('is 404 when there is no video', async () => {
    const res = await remove();
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('This product has no video');
  });

  it('is only for admins', async () => {
    await send(mp4());
    expect((await request(app).delete(URL)).status).toBe(401);
    expect((await remove(tokenFor('CUSTOMER'))).status).toBe(403);
    expect(storedFiles()).toHaveLength(1);
  });
});

describe('deleting a product', () => {
  it('removes its video file too, and only video files', async () => {
    await send(mp4());
    fs.writeFileSync(path.join(productFolder(), 'abc_full.webp'), 'photo');
    mockModels.Product.findUnique = jest.fn(async () => ({ id: PRODUCT }));
    mockModels.OrderItem.findFirst = jest.fn(async () => null);
    mockModels.Product.delete = jest.fn(async () => ({}));

    const res = await request(app).delete(`/api/v1/products/${PRODUCT}`).set('Authorization', tokenFor('ADMIN'));

    expect(res.status).toBe(200);
    expect(storedFiles()).toEqual(['abc_full.webp']);
  });

  it('keeps the video when the product cannot be deleted because it has orders', async () => {
    await send(mp4());
    mockModels.Product.findUnique = jest.fn(async () => ({ id: PRODUCT }));
    mockModels.OrderItem.findFirst = jest.fn(async () => ({ id: 'item-1' }));

    const res = await request(app).delete(`/api/v1/products/${PRODUCT}`).set('Authorization', tokenFor('ADMIN'));

    expect(res.status).toBe(400);
    expect(storedFiles()).toHaveLength(1);
  });
});
