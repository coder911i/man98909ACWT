const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const { REDACTED_FIELDS } = require('../src/services/backup.service');

/**
 * PRD B4 / H6.17 — backup and restore.
 *
 * The rules that matter, and that these tests pin:
 *   - secrets never leave the database inside a backup file
 *   - restore is a dry run unless explicitly committed
 *   - only an admin can do either
 */

const admin = { id: 'admin-1', email: 'a@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'user-1', email: 'c@example.com', name: 'C', phone: '9876543210', role: 'USER' };

const asAdmin = () => {
  mockModels.User.findUnique = async ({ where }) =>
    where.id === admin.id ? admin : where.id === customer.id ? customer : null;
  return { Authorization: `Bearer ${signAccessToken(admin)}` };
};
const asCustomer = () => {
  mockModels.User.findUnique = async ({ where }) =>
    where.id === customer.id ? customer : where.id === admin.id ? admin : null;
  return { Authorization: `Bearer ${signAccessToken(customer)}` };
};

beforeEach(() => {
  mockModels.__reset();

  // Every table returns one row; some carry secrets that must be stripped.
  mockModels.User.findMany = jest.fn(async () => [
    { id: 'u1', name: 'Someone', email: 'x@example.com', password: '$2b$hash', refreshToken: 'secret' }
  ]);
  mockModels.Product.findMany = jest.fn(async () => [
    { id: 'p1', name: 'Bead', price: '100.00' }
  ]);
  mockModels.AuditLog.create = jest.fn(async () => ({}));
  mockModels.AuditLog.findMany = jest.fn(async () => []);
  mockModels.Product.create = jest.fn(async ({ data }) => ({ id: data.id, ...data }));
  mockModels.Product.update = jest.fn(async ({ data }) => ({ id: data.id, ...data }));
  mockModels.User.create = jest.fn(async ({ data }) => ({ id: data.id, ...data }));
  mockModels.User.update = jest.fn(async ({ data }) => ({ id: data.id, ...data }));
});

describe('backup (PRD B4)', () => {
  it('requires an admin', async () => {
    await request(app).post('/api/v1/admin/backup').expect(401);
    await request(app).post('/api/v1/admin/backup').set(asCustomer()).expect(403);
  });

  it('returns a snapshot with counts', async () => {
    const res = await request(app).post('/api/v1/admin/backup').set(asAdmin()).expect(200);
    expect(res.body.data.tables).toBeTruthy();
    expect(res.body.data.counts).toBeTruthy();
    expect(res.body.data.version).toBe(1);
  });

  it('never writes a password or a refresh token into the file', async () => {
    const res = await request(app).post('/api/v1/admin/backup').set(asAdmin()).expect(200);
    const serialised = JSON.stringify(res.body.data.tables);

    // The real values must not appear anywhere in the snapshot.
    expect(serialised).not.toContain('$2b$hash');
    expect(serialised).not.toContain('"secret"');
    // And the field itself is marked, so a reader knows it was removed on purpose.
    expect(serialised).toContain('[redacted]');
    REDACTED_FIELDS.forEach((field) => {
      expect(serialised).not.toMatch(new RegExp(`"${field}":"(?!\\[redacted\\])`));
    });
  });

  it('audits the backup', async () => {
    await request(app).post('/api/v1/admin/backup').set(asAdmin()).expect(200);
    expect(mockModels.AuditLog.create).toHaveBeenCalled();
  });
});

describe('restore (PRD B4)', () => {
  const snapshot = {
    version: 1,
    tables: {
      Product: [
        { id: 'p-new', name: 'Restored Bead', price: '250.00' },
        { id: 'p1', name: 'Existing Bead', price: '100.00' }
      ]
    }
  };

  it('requires an admin', async () => {
    await request(app).post('/api/v1/admin/backup/restore').send({ snapshot }).expect(401);
  });

  it('is a dry run by default — nothing is written', async () => {
    const res = await request(app)
      .post('/api/v1/admin/backup/restore')
      .set(asAdmin())
      .send({ snapshot })
      .expect(200);

    expect(res.body.data.committed).toBe(false);
    expect(mockModels.Product.create).not.toHaveBeenCalled();
    expect(mockModels.Product.update).not.toHaveBeenCalled();
  });

  it('reports what it would create and update', async () => {
    const res = await request(app)
      .post('/api/v1/admin/backup/restore')
      .set(asAdmin())
      .send({ snapshot })
      .expect(200);

    expect(res.body.data.summary).toMatchObject({ create: 1, update: 1 });
  });

  it('writes only when commit is true', async () => {
    const res = await request(app)
      .post('/api/v1/admin/backup/restore')
      .set(asAdmin())
      .send({ snapshot, commit: true })
      .expect(200);

    expect(res.body.data.committed).toBe(true);
    expect(mockModels.Product.create).toHaveBeenCalledTimes(1);
    expect(mockModels.Product.update).toHaveBeenCalledTimes(1);
  });

  it('refuses a file that is not a backup', async () => {
    const res = await request(app)
      .post('/api/v1/admin/backup/restore')
      .set(asAdmin())
      .send({ hello: 'world' })
      .expect(400);
    expect(res.body.message).toMatch(/not a backup/i);
  });

  it('does not write "[redacted]" back over a real password', async () => {
    mockModels.User.findMany = jest.fn(async () => [{ id: 'u1' }]); // u1 exists
    mockModels.User.update = jest.fn(async ({ data }) => data);

    await request(app)
      .post('/api/v1/admin/backup/restore')
      .set(asAdmin())
      .send({
        commit: true,
        snapshot: {
          version: 1,
          tables: { User: [{ id: 'u1', name: 'Someone', password: '[redacted]' }] }
        }
      })
      .expect(200);

    // The redaction placeholder is dropped, not written — writing it would lock
    // every user out of their account.
    const written = mockModels.User.update.mock.calls[0][0].data;
    expect(written.password).toBeUndefined();
    expect(written.name).toBe('Someone');
  });
});
