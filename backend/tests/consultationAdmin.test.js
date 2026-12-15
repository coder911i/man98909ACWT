const fs = require('fs');
const path = require('path');
const request = require('supertest');
const sharp = require('sharp');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const { genericContent, services } = require('../src/data/consultationCatalog');

const token = (role) => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};
const asAdmin = () => ({ Authorization: `Bearer ${token('ADMIN')}` });

const existing = { id: 's1', category: 'astrology', slug: 'birth-chart-analysis', title: 'Birth Chart Analysis', isActive: true, sortOrder: 1, imageUrl: '/uploads/services/old.webp' };

beforeEach(() => {
  mockModels.ConsultationService.findUnique = jest.fn(async ({ where }) => (where.id === 's1' ? { ...existing } : null));
  // Six services numbered 1-6 in astrology, none in the other categories.
  mockModels.ConsultationService.findMany = jest.fn(async ({ where }) =>
    where.category === 'astrology' ? [1, 2, 3, 4, 5, 6].map((n) => ({ id: `a${n}`, sortOrder: n })) : []
  );
  mockModels.ConsultationService.create = jest.fn(async ({ data }) => ({ id: 'new', ...data }));
  mockModels.ConsultationService.update = jest.fn(async ({ where, data }) => ({ ...existing, id: where.id, ...data }));
  mockModels.ConsultationService.delete = jest.fn(async () => ({}));
  mockModels.ConsultationBooking.count = jest.fn(async () => 0);
});

describe('consultation catalogue', () => {
  it('still has the 20 services of the brief: 6 astrology, 8 numerology, 6 vastu', () => {
    const count = (c) => services.filter((s) => s.category === c).length;
    expect([count('astrology'), count('numerology'), count('vastu')]).toEqual([6, 8, 6]);
    expect(new Set(services.map((s) => s.slug)).size).toBe(20);
  });
});

describe('admin: create service', () => {
  const post = (fields) => request(app).post('/api/v1/consultations/admin/services').set(asAdmin()).send(fields);

  it('is admin-only', async () => {
    await request(app).post('/api/v1/consultations/admin/services').send({}).expect(401);
    await request(app).post('/api/v1/consultations/admin/services').set({ Authorization: `Bearer ${token('USER')}` }).send({}).expect(403);
    expect(mockModels.ConsultationService.create).not.toHaveBeenCalled();
  });

  it('needs a valid category and a title', async () => {
    await post({ title: 'Palm Reading' }).expect(400);
    await post({ category: 'tarot', title: 'Palm Reading' }).expect(400);
    await post({ category: 'astrology', title: '   ' }).expect(400);
    expect(mockModels.ConsultationService.create).not.toHaveBeenCalled();
  });

  it('creates a service with a slug, default page content and the next display order', async () => {
    mockModels.ConsultationService.findUnique = jest.fn(async () => null); // no slug clash
    const res = await post({ category: 'astrology', title: 'Palm Reading!', shortDescription: 'Read your palm.' }).expect(201);
    const data = mockModels.ConsultationService.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ category: 'astrology', title: 'Palm Reading!', slug: 'palm-reading', sortOrder: 7, shortDescription: 'Read your palm.' });
    expect(data.isActive).toBeUndefined(); // the database default (visible) applies
    expect(data.content).toEqual(genericContent('Palm Reading!'));
    expect(res.body.data.slug).toBe('palm-reading');
  });

  it('adds -2 to the slug when another service already has it', async () => {
    mockModels.ConsultationService.findUnique = jest.fn(async ({ where }) => (where.slug === 'palm-reading' ? { id: 'x' } : null));
    await post({ category: 'vastu', title: 'Palm Reading' }).expect(201);
    expect(mockModels.ConsultationService.create.mock.calls[0][0].data.slug).toBe('palm-reading-2');
  });

  it('starts at order 1 in an empty category and honours an explicit order and visibility', async () => {
    mockModels.ConsultationService.findUnique = jest.fn(async () => null);
    await post({ category: 'vastu', title: 'A' + 'b'.repeat(10) }).expect(201);
    expect(mockModels.ConsultationService.create.mock.calls[0][0].data.sortOrder).toBe(1);
    mockModels.ConsultationService.findMany = jest.fn(async () => [{ id: 'v1', sortOrder: 1 }, { id: 'v2', sortOrder: 2 }]);
    await post({ category: 'vastu', title: 'Second', sortOrder: 3, isActive: false }).expect(201);
    expect(mockModels.ConsultationService.create.mock.calls[1][0].data).toMatchObject({ sortOrder: 3, isActive: false });
  });

  it('accepts custom page content, but only as a JSON object', async () => {
    mockModels.ConsultationService.findUnique = jest.fn(async () => null);
    const content = { intro: ['Hello'], receive: ['A'] };
    await post({ category: 'numerology', title: 'Custom', content }).expect(201);
    expect(mockModels.ConsultationService.create.mock.calls[0][0].data.content).toEqual(content);
    await post({ category: 'numerology', title: 'Custom', content: ['nope'] }).expect(400);
    await post({ category: 'numerology', title: 'Custom', content: 'not json' }).expect(400);
    await post({ category: 'numerology', title: 'Custom', content: 5 }).expect(400);
  });

  it('stores an uploaded image (multipart, content sent as a JSON string) and returns its path', async () => {
    mockModels.ConsultationService.findUnique = jest.fn(async () => null);
    const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#c9a227' } }).png().toBuffer();
    const res = await request(app)
      .post('/api/v1/consultations/admin/services')
      .set(asAdmin())
      .field('category', 'astrology')
      .field('title', 'With Image')
      .field('content', JSON.stringify({ intro: ['x'] }))
      .attach('image', png, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    const url = res.body.data.imageUrl;
    expect(url).toMatch(/\/uploads\/services\/[0-9a-f-]+\.webp$/);
    expect(res.body.data.content).toEqual({ intro: ['x'] });
    const file = path.join(__dirname, '..', 'uploads', 'services', path.basename(url));
    try {
      const meta = await sharp(fs.readFileSync(file)).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual(['webp', 1200, 800]);
    } finally {
      fs.unlinkSync(file); // keep the real uploads folder clean
    }
  });

  it('rejects a non-image upload', async () => {
    await request(app)
      .post('/api/v1/consultations/admin/services')
      .set(asAdmin())
      .field('category', 'astrology')
      .field('title', 'Bad file')
      .attach('image', Buffer.from('<?php ?>'), { filename: 'x.php', contentType: 'application/x-php' });
    expect(mockModels.ConsultationService.create).not.toHaveBeenCalled();
  });
});

describe('admin: update service', () => {
  const put = (id, fields) => request(app).put(`/api/v1/consultations/admin/services/${id}`).set(asAdmin()).send(fields);

  it('still updates the old fields with a plain JSON body, changing nothing else', async () => {
    await put('s1', { title: ' New title ', isActive: false }).expect(200);
    expect(mockModels.ConsultationService.update.mock.calls[0][0]).toEqual({ where: { id: 's1' }, data: { title: 'New title', isActive: false } });
  });

  it('can move a service to another category, where it goes last', async () => {
    await put('s1', { category: 'vastu' }).expect(200);
    expect(mockModels.ConsultationService.update.mock.calls[0][0].data).toEqual({ category: 'vastu', sortOrder: 1 });
    await put('s1', { category: 'tarot' }).expect(400);
  });

  it('can remove the image', async () => {
    await put('s1', { removeImage: true }).expect(200);
    expect(mockModels.ConsultationService.update.mock.calls[0][0].data).toEqual({ imageUrl: null });
  });

  it('does not allow an empty title or bad content, and 404s for an unknown service', async () => {
    await put('s1', { title: '  ' }).expect(400);
    await put('s1', { content: '[1,2]' }).expect(400);
    await put('nope', { title: 'x' }).expect(404);
    expect(mockModels.ConsultationService.update).not.toHaveBeenCalled();
  });

  it('never changes the slug, so existing links keep working', async () => {
    await put('s1', { title: 'Totally different title', slug: 'hacked' }).expect(200);
    expect(mockModels.ConsultationService.update.mock.calls[0][0].data.slug).toBeUndefined();
  });
});

describe('admin: delete service', () => {
  const del = (id, headers = asAdmin()) => request(app).delete(`/api/v1/consultations/admin/services/${id}`).set(headers);

  it('is admin-only', async () => {
    await request(app).delete('/api/v1/consultations/admin/services/s1').expect(401);
    await del('s1', { Authorization: `Bearer ${token('USER')}` }).expect(403);
  });

  it('deletes a service that has never been booked', async () => {
    const res = await del('s1').expect(200);
    expect(res.body.data).toEqual({ deleted: true });
    expect(mockModels.ConsultationService.delete).toHaveBeenCalledWith({ where: { id: 's1' } });
  });

  it('hides a service that has bookings instead, so booking history survives', async () => {
    mockModels.ConsultationBooking.count = jest.fn(async () => 3);
    const res = await del('s1').expect(200);
    expect(res.body.data).toEqual({ deactivated: true });
    expect(mockModels.ConsultationService.delete).not.toHaveBeenCalled();
    expect(mockModels.ConsultationService.update).toHaveBeenCalledWith({ where: { id: 's1' }, data: { isActive: false } });
  });

  it('404s for an unknown service', async () => {
    await del('nope').expect(404);
  });
});
