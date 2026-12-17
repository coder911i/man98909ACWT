// In-memory stand-in for `src/models/index.js`, wired in via jest.config.js
// moduleNameMapper. Tests must never hit the real (remote, shared) Prisma
// database — this gives each test file its own isolated fake DB with just
// enough of the Prisma Client surface for the auth flows under test.

let users = [];
let refreshTokens = [];
let counter = 0;

const nextId = () => `id-${++counter}`;
// A shallow copy (not JSON round-tripping) so Date fields stay real Date
// instances, matching what the real Prisma Client returns — a JSON clone
// would silently turn `expiresAt` etc. into strings and break `.getTime()`
// calls in application code that are perfectly correct against real Prisma.
const clone = (obj) => (obj ? { ...obj } : obj);

const matchWhere = (obj, where) =>
  Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return cond.in.includes(obj[key]);
      if ('not' in cond) return obj[key] !== cond.not;
      if ('gte' in cond) return obj[key] >= cond.gte;
    }
    return obj[key] === cond;
  });

const applySelect = (obj, select) => {
  if (!obj || !select) return clone(obj);
  const result = {};
  Object.keys(select).forEach((key) => {
    if (select[key]) result[key] = obj[key];
  });
  return clone(result);
};

const notFoundError = () => Object.assign(new Error('Record to update not found.'), { code: 'P2025' });

// Generic no-op delegate so any model the app touches but these tests don't
// care about (Category, Product, Order, ...) fails soft instead of
// throwing "X is not a function".
const genericDelegate = () => ({
  findMany: async () => [],
  findFirst: async () => null,
  findUnique: async () => null,
  count: async () => 0,
  create: async ({ data }) => clone({ id: nextId(), ...data }),
  update: async () => {
    throw notFoundError();
  },
  updateMany: async () => ({ count: 0 }),
  delete: async () => {
    throw notFoundError();
  }
});

const User = {
  async findUnique({ where, select }) {
    const user = users.find((u) => matchWhere(u, where));
    return user ? applySelect(user, select) : null;
  },
  async findMany({ where = {} } = {}) {
    return users.filter((u) => matchWhere(u, where)).map((u) => clone(u));
  },
  async findFirst({ where = {}, select } = {}) {
    const user = users.find((u) => matchWhere(u, where));
    return user ? applySelect(user, select) : null;
  },
  async count({ where = {} } = {}) {
    return users.filter((u) => matchWhere(u, where)).length;
  },
  async create({ data, select }) {
    const user = {
      id: nextId(),
      createdAt: new Date(),
      updatedAt: new Date(),
      phone: null,
      ...data
    };
    users.push(user);
    return applySelect(user, select);
  },
  async update({ where, data, select }) {
    const user = users.find((u) => matchWhere(u, where));
    if (!user) throw notFoundError();
    Object.assign(user, data, { updatedAt: new Date() });
    return applySelect(user, select);
  },
  async delete({ where }) {
    const idx = users.findIndex((u) => matchWhere(u, where));
    if (idx === -1) throw notFoundError();
    const [removed] = users.splice(idx, 1);
    return clone(removed);
  }
};

const RefreshToken = {
  async create({ data }) {
    const record = {
      id: nextId(),
      revokedAt: null,
      replacedByTokenHash: null,
      createdAt: new Date(),
      ...data
    };
    refreshTokens.push(record);
    return clone(record);
  },
  async findUnique({ where }) {
    const record = refreshTokens.find((r) => matchWhere(r, where));
    return record ? clone(record) : null;
  },
  async update({ where, data }) {
    const record = refreshTokens.find((r) => matchWhere(r, where));
    if (!record) throw notFoundError();
    Object.assign(record, data);
    return clone(record);
  },
  async updateMany({ where, data }) {
    const matched = refreshTokens.filter((r) => matchWhere(r, where));
    matched.forEach((r) => Object.assign(r, data));
    return { count: matched.length };
  }
};

// Just enough of PhoneOtp for the OTP service: create / lookup / burn attempts.
let phoneOtps = [];
const PhoneOtp = {
  async create({ data }) {
    const record = { id: nextId(), attempts: 0, consumedAt: null, createdAt: new Date(), ...data };
    phoneOtps.push(record);
    return clone(record);
  },
  async findMany({ where = {}, orderBy } = {}) {
    const rows = phoneOtps.filter((r) => matchWhere(r, where)).map(clone);
    if (orderBy && orderBy.createdAt === 'desc') rows.sort((a, b) => b.createdAt - a.createdAt);
    return rows;
  },
  async findFirst({ where = {}, orderBy } = {}) {
    const rows = await PhoneOtp.findMany({ where, orderBy });
    return rows[0] || null;
  },
  async update({ where, data }) {
    const record = phoneOtps.find((r) => matchWhere(r, where));
    if (!record) throw notFoundError();
    Object.entries(data).forEach(([k, v]) => {
      record[k] = v && typeof v === 'object' && 'increment' in v ? record[k] + v.increment : v;
    });
    return clone(record);
  },
  async updateMany({ where, data }) {
    const matched = phoneOtps.filter((r) => matchWhere(r, where));
    matched.forEach((r) => Object.assign(r, data));
    return { count: matched.length };
  },
  async delete({ where }) {
    const idx = phoneOtps.findIndex((r) => matchWhere(r, where));
    if (idx === -1) throw notFoundError();
    const [removed] = phoneOtps.splice(idx, 1);
    return clone(removed);
  }
};

// Newsletter subscribers: a real in-memory store rather than the generic
// no-op, because the subscribe flow's whole point is the duplicate/undo case.
let newsletterSubscribers = [];
const NewsletterSubscriber = {
  async findUnique({ where }) {
    const row = newsletterSubscribers.find((r) => matchWhere(r, where));
    return row ? clone(row) : null;
  },
  async findMany({ orderBy, take, skip } = {}) {
    let rows = newsletterSubscribers.map(clone);
    if (orderBy && orderBy.createdAt === 'desc') rows.sort((a, b) => b.createdAt - a.createdAt);
    const start = skip || 0;
    return rows.slice(start, take ? start + take : undefined);
  },
  async count() {
    return newsletterSubscribers.length;
  },
  async create({ data }) {
    const record = { id: nextId(), isActive: true, unsubscribedAt: null, createdAt: new Date(), ...data };
    newsletterSubscribers.push(record);
    return clone(record);
  },
  async update({ where, data }) {
    const record = newsletterSubscribers.find((r) => matchWhere(r, where));
    if (!record) throw notFoundError();
    Object.assign(record, data);
    return clone(record);
  }
};

// Saved products, unique per (userId, productId) like the real table.
let wishlistItems = [];
const WishlistItem = {
  async findMany({ where = {}, orderBy, select, include } = {}) {
    let rows = wishlistItems.filter((r) => matchWhere(r, where)).map(clone);
    if (orderBy && orderBy.createdAt === 'desc') rows.sort((a, b) => b.createdAt - a.createdAt);
    if (select) return rows.map((r) => applySelect(r, select));
    if (include) {
      rows = rows.map((r) => ({ ...r, product: { id: r.productId, name: 'Test product', slug: 'test-product', price: 100 } }));
    }
    return rows;
  },
  async findFirst({ where = {} } = {}) {
    const row = wishlistItems.find((r) => matchWhere(r, where));
    return row ? clone(row) : null;
  },
  async create({ data }) {
    const record = { id: nextId(), createdAt: new Date(), ...data };
    wishlistItems.push(record);
    return clone(record);
  },
  async delete({ where }) {
    const idx = wishlistItems.findIndex((r) => matchWhere(r, where));
    if (idx === -1) throw notFoundError();
    const [removed] = wishlistItems.splice(idx, 1);
    return clone(removed);
  }
};

// Coupons: a real store with the unique-code rule, because the first-login
// discount retries on a code collision.
let coupons = [];
const Coupon = {
  async findUnique({ where }) {
    const row = coupons.find((c) => matchWhere(c, where));
    return row ? clone(row) : null;
  },
  async findFirst({ where = {} } = {}) {
    const row = coupons.find((c) => matchWhere(c, where));
    return row ? clone(row) : null;
  },
  async findMany({ where = {} } = {}) {
    return coupons.filter((c) => matchWhere(c, where)).map(clone);
  },
  async create({ data }) {
    if (data.code && coupons.some((c) => c.code === data.code)) {
      throw Object.assign(new Error('Unique constraint failed on the fields: (`code`)'), { code: 'P2002' });
    }
    const record = { id: nextId(), usedCount: 0, isActive: true, createdAt: new Date(), ...data };
    coupons.push(record);
    return clone(record);
  },
  async update({ where, data }) {
    const row = coupons.find((c) => matchWhere(c, where));
    if (!row) throw notFoundError();
    Object.assign(row, data);
    return clone(row);
  }
};

const reset = () => {
  users = [];
  refreshTokens = [];
  phoneOtps = [];
  newsletterSubscribers = [];
  wishlistItems = [];
  coupons = [];
  counter = 0;
};

module.exports = {
  // $transaction: a list of already-created operations, or a callback that gets the option models
  prisma: {
    $transaction: async (arg) =>
      typeof arg === 'function'
        ? arg({ productOptionGroup: module.exports.ProductOptionGroup, productOptionChoice: module.exports.ProductOptionChoice })
        : Promise.all(arg)
  },
  User,
  RefreshToken,
  PhoneOtp,
  NewsletterSubscriber,
  Coupon,
  AuditLog: genericDelegate(),
  Banner: genericDelegate(),
  FaqEntry: genericDelegate(),
  ContentPoint: genericDelegate(),
  ReturnRequest: genericDelegate(),
  SupportTicket: genericDelegate(),
  SupportMessage: genericDelegate(),
  WishlistItem,
  Category: genericDelegate(),
  Subcategory: genericDelegate(),
  Announcement: genericDelegate(),
  ProductOnDemandSubmission: genericDelegate(),
  ConsultationRequest: genericDelegate(),
  Cart: genericDelegate(),
  Product: genericDelegate(),
  ProductImage: genericDelegate(),
  ProductOptionGroup: genericDelegate(),
  ProductOptionChoice: genericDelegate(),
  Address: genericDelegate(),
  Order: genericDelegate(),
  OrderItem: genericDelegate(),
  OrderItemOption: genericDelegate(),
  OrderTracking: genericDelegate(),
  Payment: genericDelegate(),
  Astrologer: genericDelegate(),
  MobileNumerologyRule: genericDelegate(),
  MobileNumerologyReport: genericDelegate(),
  MobileNumberRequest: genericDelegate(),
  RudrakshaReport: genericDelegate(),
  ConsultationService: genericDelegate(),
  ConsultationBooking: genericDelegate(),
  ProductFaq: genericDelegate(),
  StoreSettings: genericDelegate(),
  EmailLog: genericDelegate(),
  Review: genericDelegate(),
  Blog: genericDelegate(),

  __reset: reset,
  __getUsers: () => users,
  __getRefreshTokens: () => refreshTokens
};
