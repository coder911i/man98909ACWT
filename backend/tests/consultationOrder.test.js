const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

// "Display order" is a position inside a category: choosing 1 must put the service first.
// These run against a small fake table that sorts the way the query asks, then read the
// result back through the same public list the website uses.

let rows;
let created = 0;

const compare = (orderBy) => (a, b) => {
  for (const rule of orderBy) {
    const [key, direction] = Object.entries(rule)[0];
    if (a[key] !== b[key]) return (a[key] < b[key] ? -1 : 1) * (direction === 'asc' ? 1 : -1);
  }
  return 0; // a tie: the fake keeps table order, a real database may not
};

const row = (id, category, sortOrder, at, extra = {}) => ({
  id, category, sortOrder, title: id, slug: id, isActive: true, createdAt: new Date(2026, 0, at), consultants: [], ...extra
});

const admin = { id: 'ADMIN-1', email: 'admin@example.com', name: 'A', phone: null, role: 'ADMIN' };
let auth;

beforeEach(() => {
  // The saved data that prompted this: two astrology services numbered 2 and none numbered 1.
  rows = [
    row('career', 'astrology', 2, 2),
    row('birth', 'astrology', 2, 1),
    row('marriage', 'astrology', 3, 3),
    row('health', 'astrology', 4, 4),
    row('mobile', 'numerology', 1, 5),
    row('name', 'numerology', 2, 6)
  ];
  mockModels.User.findUnique = async () => admin;
  auth = { Authorization: `Bearer ${signAccessToken(admin)}` };
  Object.assign(mockModels.ConsultationService, {
    findMany: async ({ where = {}, orderBy = [] } = {}) =>
      rows
        .filter((r) => Object.entries(where).every(([k, v]) => r[k] === v))
        .sort(compare([].concat(orderBy)))
        .map((r) => ({ ...r })),
    findUnique: async ({ where }) => rows.find((r) => (where.id ? r.id === where.id : r.slug === where.slug)) || null,
    update: jest.fn(async ({ where, data }) => Object.assign(rows.find((r) => r.id === where.id), data)),
    create: async ({ data }) => {
      created += 1;
      const added = row(`new-${created}`, data.category, data.sortOrder, 20 + created, data);
      rows.push(added);
      return added;
    }
  });
});

const onWebsite = async (category) => {
  const res = await request(app).get(`/api/v1/consultations/services?category=${category}`).expect(200);
  return res.body.data.map((s) => s.id);
};
const numbers = (category) =>
  rows.filter((r) => r.category === category).map((r) => r.sortOrder).sort((a, b) => a - b);
const save = (id, fields) => request(app).put(`/api/v1/consultations/admin/services/${id}`).set(auth).send(fields);

test('services sharing a number are listed oldest first, the same every time', async () => {
  expect(await onWebsite('astrology')).toEqual(['birth', 'career', 'marriage', 'health']);
});

test('the admin list uses the same order as the website', async () => {
  const res = await request(app).get('/api/v1/consultations/admin/services').set(auth).expect(200);
  expect(res.body.data.filter((s) => s.category === 'astrology').map((s) => s.id)).toEqual(await onWebsite('astrology'));
});

test('setting 1 moves a service to the top and renumbers the category 1, 2, 3, 4', async () => {
  const res = await save('marriage', { sortOrder: '1' }).expect(200);

  expect(res.body.data.sortOrder).toBe(1);
  expect(await onWebsite('astrology')).toEqual(['marriage', 'birth', 'career', 'health']);
  expect(numbers('astrology')).toEqual([1, 2, 3, 4]);
});

test('works for a service that shares its number: 1 beats the one it was tied with', async () => {
  await save('career', { sortOrder: '1' }).expect(200);
  expect(await onWebsite('astrology')).toEqual(['career', 'birth', 'marriage', 'health']);
});

test('moving down lands exactly on the chosen position', async () => {
  await save('birth', { sortOrder: '3' }).expect(200);
  expect(await onWebsite('astrology')).toEqual(['career', 'marriage', 'birth', 'health']);
  expect(numbers('astrology')).toEqual([1, 2, 3, 4]);
});

test.each([['99', 'last'], ['0', 'first'], ['-4', 'first']])('a position of %s means %s', async (sortOrder, where) => {
  await save('marriage', { sortOrder }).expect(200);
  const list = await onWebsite('astrology');
  expect(where === 'first' ? list[0] : list[list.length - 1]).toBe('marriage');
  expect(numbers('astrology')).toEqual([1, 2, 3, 4]);
});

test('leaves other categories alone', async () => {
  await save('health', { sortOrder: '1' }).expect(200);
  expect(numbers('numerology')).toEqual([1, 2]);
  expect(await onWebsite('numerology')).toEqual(['mobile', 'name']);
});

test('saving other details without a position moves nothing', async () => {
  await save('marriage', { title: 'Marriage', sortOrder: '' }).expect(200);
  await save('marriage', { shortDescription: 'x' }).expect(200);
  expect(mockModels.ConsultationService.update).toHaveBeenCalledTimes(2);
  expect(await onWebsite('astrology')).toEqual(['birth', 'career', 'marriage', 'health']);
});

test.each(['first', '1.5'])('refuses "%s" as a position and changes nothing', async (sortOrder) => {
  const res = await save('marriage', { sortOrder }).expect(400);
  expect(res.body.message).toBe('Display order must be a whole number');
  expect(mockModels.ConsultationService.update).not.toHaveBeenCalled();
});

test('a move to another category goes last there and closes the gap behind', async () => {
  await save('career', { category: 'numerology' }).expect(200);

  expect(await onWebsite('numerology')).toEqual(['mobile', 'name', 'career']);
  expect(numbers('numerology')).toEqual([1, 2, 3]);
  expect(await onWebsite('astrology')).toEqual(['birth', 'marriage', 'health']);
  expect(numbers('astrology')).toEqual([1, 2, 3]);
});

test('a move to another category can pick its position there', async () => {
  await save('career', { category: 'numerology', sortOrder: '1' }).expect(200);
  expect(await onWebsite('numerology')).toEqual(['career', 'mobile', 'name']);
});

test('a new service goes last, or exactly where asked', async () => {
  const add = (fields) =>
    request(app).post('/api/v1/consultations/admin/services').set(auth).send({ category: 'astrology', ...fields }).expect(201);

  const last = (await add({ title: 'Palm' })).body.data;
  expect(last.sortOrder).toBe(5);

  const second = (await add({ title: 'Face', sortOrder: '2' })).body.data;
  expect(await onWebsite('astrology')).toEqual(['birth', second.id, 'career', 'marriage', 'health', last.id]);
  expect(numbers('astrology')).toEqual([1, 2, 3, 4, 5, 6]);
});
