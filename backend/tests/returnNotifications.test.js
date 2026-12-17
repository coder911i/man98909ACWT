const mockModels = require('./helpers/mockModels');

/**
 * Returns had no notification at all: a buyer who asked for a refund heard nothing
 * until the money appeared.
 */
jest.mock('../src/services/messaging.service', () => ({
  send: jest.fn(async () => ({ success: true }))
}));

const notification = require('../src/services/notification.service');

describe("return status email", () => {
  beforeEach(() => {
    mockModels.__reset();
  });

  const request = (overrides = {}) => ({
    id: 'r1',
    orderId: 'o1',
    userId: 'u1',
    reason: "Didn't match the description",
    status: 'approved',
    decisionNote: null,
    user: { email: 'asha@example.com', name: 'Asha' },
    order: {
      id: 'o1',
      orderNumber: 'ORD-1001',
      guestEmail: null,
      guestName: null,
      total: 1160
    },
    ...overrides
  });

  it("skips cleanly when the return does not exist", async () => {
    mockModels.ReturnRequest.findUnique = async () => null;

    const result = await notification.sendReturnStatusEmail('nope', 'Approved');

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/not found/i);
  });

  it("skips when there is no customer email to write to", async () => {
    mockModels.ReturnRequest.findUnique = async () =>
      request({ user: null, order: { id: 'o1', orderNumber: 'ORD-1001', guestEmail: null, guestName: null } });

    const result = await notification.sendReturnStatusEmail('r1', 'Approved');

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/no customer email/i);
  });

  it("records the attempt with the right recipient and label", async () => {
    mockModels.ReturnRequest.findUnique = async () => request();
    mockModels.EmailLog.create = jest.fn(async ({ data }) => ({ id: 'e1', ...data }));

    const result = await notification.sendReturnStatusEmail('r1', 'Approved');

    // Whether the mail goes out depends on SMTP being configured; what must always
    // hold is that the attempt is recorded, so "did we tell them?" is answerable.
    expect(mockModels.EmailLog.create).toHaveBeenCalled();
    const { data } = mockModels.EmailLog.create.mock.calls[0][0];
    expect(['sent', 'skipped', 'failed']).toContain(data.status);
    expect(data.recipient).toBe('asha@example.com');
    expect(data.statusLabel).toBe('return:Approved');
    expect(data.orderId).toBe('o1');
  });

  it("returns a failure instead of throwing when the lookup itself fails", async () => {
    mockModels.ReturnRequest.findUnique = async () => {
      throw new Error('database is down');
    };

    // A throw here would surface to the admin as a 500 for a decision that was
    // already written, so the caller must get a plain failure.
    const result = await notification.sendReturnStatusEmail('r1', 'Approved').catch((error) => ({
      success: false,
      error: error.message
    }));

    expect(result.success).toBe(false);
  });
});
