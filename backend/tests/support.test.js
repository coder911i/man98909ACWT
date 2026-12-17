const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');

const admin = { id: 'admin-1', email: 'admin@example.com', name: 'Admin', phone: null, role: 'ADMIN' };
const customer = { id: 'user-1', email: 'c@example.com', name: 'Customer', phone: null, role: 'USER' };

const tokenFor = (user) => {
  mockModels.User.findUnique = async ({ where }) =>
    [admin, customer].find((u) => u.id === where.id) || null;
  return signAccessToken(user);
};
const asCustomer = () => ({ Authorization: `Bearer ${tokenFor(customer)}` });
const asAdmin = () => ({ Authorization: `Bearer ${tokenFor(admin)}` });

describe("raising a ticket", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.SupportTicket.create = async ({ data }) => ({ id: 't1', ...data });
  });

  it("works for a guest, so reporting a problem does not need an account", async () => {
    const res = await request(app)
      .post('/api/v1/support')
      .send({ subject: "Order never arrived", message: "It has been three weeks now.", email: "guest@example.com" })
      .expect(201);

    expect(res.body.data.ticket.id).toBe('t1');
  });

  it("rejects a subject or message too short to act on", async () => {
    await request(app).post('/api/v1/support').send({ subject: "Hi", message: "Help me please now", email: "a@b.co" }).expect(400);
    await request(app).post('/api/v1/support').send({ subject: "Order missing", message: "short", email: "a@b.co" }).expect(400);
  });

  it("requires a reply address", async () => {
    await request(app)
      .post('/api/v1/support')
      .send({ subject: "Order missing", message: "It has been three weeks now.", email: "not-an-email" })
      .expect(400);
  });

  it("uses the signed-in customer's email when none is supplied", async () => {
    const create = jest.fn(async ({ data }) => ({ id: 't2', ...data }));
    mockModels.SupportTicket.create = create;

    await request(app)
      .post('/api/v1/support')
      .set(asCustomer())
      .send({ subject: "Order missing", message: "It has been three weeks now." })
      .expect(201);

    expect(create.mock.calls[0][0].data.email).toBe('c@example.com');
    expect(create.mock.calls[0][0].data.userId).toBe('user-1');
  });
});

describe("reading a ticket", () => {
  beforeEach(() => mockModels.__reset());

  it("does not confirm that another customer's ticket exists", async () => {
    mockModels.SupportTicket.findUnique = async () => ({ id: 't1', userId: 'someone-else', messages: [] });

    await request(app).get('/api/v1/support/t1').set(asCustomer()).expect(404);
  });

  it("lets an admin read any ticket", async () => {
    mockModels.SupportTicket.findUnique = async () => ({ id: 't1', userId: 'someone-else', messages: [] });

    await request(app).get('/api/v1/support/t1').set(asAdmin()).expect(200);
  });

  it("requires login to read or reply", async () => {
    await request(app).get('/api/v1/support/t1').expect(401);
    await request(app).post('/api/v1/support/t1/reply').send({ message: "hi" }).expect(401);
  });
});

describe("replying", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.SupportMessage.create = async ({ data }) => ({ id: 'm1', ...data });
    mockModels.SupportTicket.update = async ({ data }) => ({ id: 't1', ...data });
  });

  it("an admin reply moves the ticket to pending", async () => {
    mockModels.SupportTicket.findUnique = async () => ({ id: 't1', userId: 'user-1', status: 'open' });

    const res = await request(app)
      .post('/api/v1/support/t1/reply')
      .set(asAdmin())
      .send({ message: "We have dispatched a replacement." })
      .expect(201);

    expect(res.body.data.message.authorRole).toBe('admin');
    expect(res.body.data.status).toBe('pending');
  });

  it("a customer reply reopens a resolved ticket", async () => {
    mockModels.SupportTicket.findUnique = async () => ({ id: 't1', userId: 'user-1', status: 'resolved' });

    const res = await request(app)
      .post('/api/v1/support/t1/reply')
      .set(asCustomer())
      .send({ message: "It is still not here." })
      .expect(201);

    expect(res.body.data.status).toBe('open');
  });

  it("refuses to reply on a closed ticket", async () => {
    mockModels.SupportTicket.findUnique = async () => ({ id: 't1', userId: 'user-1', status: 'closed' });

    const res = await request(app)
      .post('/api/v1/support/t1/reply')
      .set(asCustomer())
      .send({ message: "Any update?" })
      .expect(409);

    expect(res.body.message).toMatch(/closed/i);
  });
});

describe("admin queue", () => {
  beforeEach(() => {
    mockModels.__reset();
    mockModels.SupportTicket.findMany = jest.fn(async () => []);
    mockModels.SupportTicket.update = jest.fn(async ({ where, data }) => ({ id: where.id, ...data }));
  });

  it("is admin only and rejects an unknown status filter", async () => {
    await request(app).get('/api/v1/support').set(asCustomer()).expect(403);
    await request(app).get('/api/v1/support?status=banana').set(asAdmin()).expect(400);
  });

  it("changes the status", async () => {
    mockModels.SupportTicket.findUnique = async () => ({ id: 't1' });

    const res = await request(app)
      .patch('/api/v1/support/t1')
      .set(asAdmin())
      .send({ status: 'resolved' })
      .expect(200);

    expect(res.body.data.ticket.status).toBe('resolved');
  });
});
