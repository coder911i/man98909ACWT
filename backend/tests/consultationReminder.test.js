jest.mock('../src/config/mailer', () => ({ sendMail: jest.fn(async () => ({})) }));

const mockModels = require('./helpers/mockModels');
const mailer = require('../src/config/mailer');
const reminder = require('../src/services/consultationReminder.service');

/**
 * PRD H3.6 — consultation reminders.
 *
 * A customer who books three weeks out will forget. Two rules keep the reminder
 * from becoming noise: only paid bookings, and only once each.
 */

const inHours = (n) => new Date(Date.now() + n * 60 * 60 * 1000);

const booking = (over = {}) => ({
  id: 'b1',
  ref: 'CONS-1',
  customerName: 'Customer',
  customerEmail: 'c@example.com',
  status: 'paid',
  slotStart: inHours(12),
  reminderSentAt: null,
  ...over
});

beforeEach(() => {
  mockModels.__reset();
  mockModels.ConsultationBooking.findMany = jest.fn(async () => []);
  mockModels.ConsultationBooking.updateMany = jest.fn(async () => ({ count: 1 }));
  mailer.sendMail.mockClear();
});

describe('due reminders (PRD H3.6)', () => {
  it('only asks for paid bookings that have not been reminded', async () => {
    await reminder.dueReminders();

    const where = mockModels.ConsultationBooking.findMany.mock.calls[0][0].where;
    expect(where.status).toBe('paid');
    expect(where.reminderSentAt).toBeNull();
    // Between now and 24 hours out — a window a person can still act on.
    expect(where.slotStart.gt).toBeInstanceOf(Date);
    expect(where.slotStart.lte).toBeInstanceOf(Date);
  });

  it('looks 24 hours ahead', async () => {
    const before = Date.now();
    await reminder.dueReminders();

    const until = mockModels.ConsultationBooking.findMany.mock.calls[0][0].where.slotStart.lte.getTime();
    const hours = (until - before) / (60 * 60 * 1000);
    expect(hours).toBeGreaterThan(23);
    expect(hours).toBeLessThan(25);
  });
});

describe('runReminders (PRD H3.6)', () => {
  it('sends one email per due booking', async () => {
    mockModels.ConsultationBooking.findMany = jest.fn(async () => [booking()]);

    const summary = await reminder.runReminders();

    expect(summary.sent).toBe(1);
    expect(mailer.sendMail).toHaveBeenCalledTimes(1);
    expect(mailer.sendMail.mock.calls[0][0].to).toBe('c@example.com');
  });

  it('claims the row before sending, so two runs cannot both send', async () => {
    mockModels.ConsultationBooking.findMany = jest.fn(async () => [booking()]);

    await reminder.runReminders();

    // The claim is the first write, and it is conditional on "not yet reminded".
    const claim = mockModels.ConsultationBooking.updateMany.mock.calls[0][0];
    expect(claim.where.reminderSentAt).toBeNull();
    expect(claim.data.reminderSentAt).toBeInstanceOf(Date);
  });

  it('skips a booking another run already claimed', async () => {
    mockModels.ConsultationBooking.findMany = jest.fn(async () => [booking()]);
    mockModels.ConsultationBooking.updateMany = jest.fn(async () => ({ count: 0 }));

    const summary = await reminder.runReminders();

    expect(summary.sent).toBe(0);
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });

  it('rolls the claim back when the send fails, so it is retried', async () => {
    mockModels.ConsultationBooking.findMany = jest.fn(async () => [booking()]);
    mailer.sendMail.mockRejectedValueOnce(new Error('smtp down'));

    const summary = await reminder.runReminders();

    expect(summary.failed).toBe(1);
    // The second updateMany is the rollback: reminderSentAt back to null.
    const rollback = mockModels.ConsultationBooking.updateMany.mock.calls[1][0];
    expect(rollback.data.reminderSentAt).toBeNull();
  });

  it('does nothing when nothing is due', async () => {
    const summary = await reminder.runReminders();

    expect(summary).toEqual({ considered: 0, sent: 0, failed: 0 });
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });
});
