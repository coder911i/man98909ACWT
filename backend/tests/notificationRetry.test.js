jest.mock('../src/config/mailer', () => ({ sendMail: jest.fn(async () => ({})) }));

const mockModels = require('./helpers/mockModels');
const mailer = require('../src/config/mailer');
const retry = require('../src/services/notificationRetry.service');

/**
 * PRD H3.10 — failed notifications are retried with backoff.
 *
 * An email that never went out is a customer who never heard from us, and nobody
 * notices until they complain. These tests pin the backoff, the give-up point, and
 * the rule that a give-up is visible rather than silent.
 */

beforeEach(() => {
  mockModels.__reset();
  mockModels.EmailLog.findUnique = jest.fn(async () => null);
  mockModels.EmailLog.findMany = jest.fn(async () => []);
  mockModels.EmailLog.update = jest.fn(async ({ data }) => ({ id: 'l1', ...data }));
  mailer.sendMail.mockClear();
});

describe('backoff', () => {
  it('doubles each attempt: 2, 4, 8, 16, 32 minutes', () => {
    expect([1, 2, 3, 4, 5].map(retry.backoffMinutes)).toEqual([2, 4, 8, 16, 32]);
  });
});

describe('scheduleRetry', () => {
  it('schedules the next attempt for a failed row', async () => {
    mockModels.EmailLog.findUnique = jest.fn(async () => ({ id: 'l1', attemptCount: 1 }));

    const before = Date.now();
    await retry.scheduleRetry('l1', 'smtp said no');

    const data = mockModels.EmailLog.update.mock.calls[0][0].data;
    expect(data.attemptCount).toBe(2);
    expect(data.errorMessage).toBe('smtp said no');
    // First retry is two minutes out.
    const wait = new Date(data.nextAttemptAt).getTime() - before;
    expect(wait).toBeGreaterThan(100 * 1000);
    expect(wait).toBeLessThan(3 * 60 * 1000);
  });

  it('stops scheduling once the attempt limit is reached', async () => {
    mockModels.EmailLog.findUnique = jest.fn(async () => ({
      id: 'l1',
      attemptCount: retry.MAX_ATTEMPTS
    }));

    await retry.scheduleRetry('l1', 'still failing');

    const data = mockModels.EmailLog.update.mock.calls[0][0].data;
    // No next attempt — but the row stays, so the failure is still visible.
    expect(data.nextAttemptAt).toBeNull();
  });
});

describe('dueRetries', () => {
  it('only asks for failed rows whose retry time has come', async () => {
    mockModels.EmailLog.findMany = jest.fn(async () => []);

    await retry.dueRetries({ limit: 10 });

    const where = mockModels.EmailLog.findMany.mock.calls[0][0].where;
    expect(where.status).toBe('failed');
    expect(where.nextAttemptAt).toMatchObject({ not: null });
    expect(where.nextAttemptAt.lte).toBeInstanceOf(Date);
  });

  it('caps the batch so a backlog cannot become an outage', async () => {
    await retry.dueRetries({ limit: 9999 });
    expect(mockModels.EmailLog.findMany.mock.calls[0][0].take).toBeLessThanOrEqual(200);
  });
});

describe('runRetries', () => {
  it('marks a successful retry as sent and clears the schedule', async () => {
    mockModels.EmailLog.findMany = jest.fn(async () => [
      { id: 'l1', recipient: 'c@example.com', subject: 'Your order', status: 'failed', attemptCount: 1 }
    ]);

    const summary = await retry.runRetries();

    expect(summary.sent).toBe(1);
    const data = mockModels.EmailLog.update.mock.calls[0][0].data;
    expect(data.status).toBe('sent');
    expect(data.nextAttemptAt).toBeNull();
  });

  it('reschedules a retry that fails again', async () => {
    mockModels.EmailLog.findMany = jest.fn(async () => [
      { id: 'l1', recipient: 'c@example.com', subject: 'Your order', status: 'failed', attemptCount: 1 }
    ]);
    mailer.sendMail.mockRejectedValueOnce(new Error('smtp down'));

    const summary = await retry.runRetries();

    expect(summary.failed).toBe(1);
    const data = mockModels.EmailLog.update.mock.calls[0][0].data;
    expect(data.status).toBe('failed');
    expect(data.nextAttemptAt).toBeTruthy();
    expect(data.errorMessage).toMatch(/smtp down/);
  });

  it('gives up visibly at the limit rather than silently', async () => {
    mockModels.EmailLog.findMany = jest.fn(async () => [
      { id: 'l1', recipient: 'c@example.com', subject: 'X', status: 'failed', attemptCount: retry.MAX_ATTEMPTS }
    ]);
    mailer.sendMail.mockRejectedValueOnce(new Error('permanent'));

    const summary = await retry.runRetries();

    expect(summary.givenUp).toBe(1);
    const data = mockModels.EmailLog.update.mock.calls[0][0].data;
    // Stays in the log, stops being retried.
    expect(data.status).toBe('failed');
    expect(data.nextAttemptAt).toBeNull();
  });

  it('does nothing when nothing is due', async () => {
    mockModels.EmailLog.findMany = jest.fn(async () => []);

    const summary = await retry.runRetries();

    expect(summary).toEqual({ considered: 0, sent: 0, failed: 0, givenUp: 0 });
    expect(mailer.sendMail).not.toHaveBeenCalled();
  });
});
