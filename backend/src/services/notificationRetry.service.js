const { EmailLog } = require('../models');
const { sendMail } = require('../config/mailer');

/**
 * Retry for failed notifications (PRD H3.10).
 *
 * A message that failed is not lost; it is scheduled. Backoff is exponential
 * because most failures are transient (a mail server blinking, a rate limit), and
 * hammering a service that is already struggling only makes the outage longer.
 *
 * After MAX_ATTEMPTS the row is left at `failed` with no next attempt, so it stops
 * being picked up but stays visible in the admin's email log. A silent permanent
 * failure is worse than a loud one.
 */

const MAX_ATTEMPTS = 5;
/** 2, 4, 8, 16, 32 minutes. */
const backoffMinutes = (attempt) => 2 ** attempt;

const isRetryable = (status) => status === 'failed';

/**
 * Schedule the next attempt for a log row that just failed.
 *
 * Called from the send path after a failed send. Safe to call with a row that is
 * already at the limit: it simply stops scheduling.
 */
const scheduleRetry = async (logId, errorMessage = null) => {
  try {
    const row = await EmailLog.findUnique({ where: { id: logId } });
    if (!row) return null;

    const attempt = Number(row.attemptCount || 1);

    if (attempt >= MAX_ATTEMPTS) {
      // Give up loudly: no next attempt, but the failure stays in the log.
      return EmailLog.update({
        where: { id: logId },
        data: { nextAttemptAt: null, lastAttemptAt: new Date(), errorMessage }
      });
    }

    return EmailLog.update({
      where: { id: logId },
      data: {
        attemptCount: attempt + 1,
        nextAttemptAt: new Date(Date.now() + backoffMinutes(attempt) * 60 * 1000),
        lastAttemptAt: new Date(),
        errorMessage
      }
    });
  } catch {
    // Scheduling is best-effort; the original failure is already logged.
    return null;
  }
};

/**
 * Everything due to be retried right now.
 *
 * Bounded, because a backlog must not turn one run into an outage.
 */
const dueRetries = async ({ limit = 50, now = new Date() } = {}) =>
  EmailLog.findMany({
    where: {
      status: 'failed',
      nextAttemptAt: { not: null, lte: now }
    },
    orderBy: { nextAttemptAt: 'asc' },
    take: Math.min(Math.max(Number(limit) || 50, 1), 200)
  });

/**
 * Run the retry pass.
 *
 * Returns a summary rather than throwing: a scheduled job that throws tells an
 * operator nothing about how far it got.
 */
const runRetries = async ({ limit = 50, now = new Date() } = {}) => {
  const due = await dueRetries({ limit, now });

  let sent = 0;
  let failed = 0;
  let givenUp = 0;

  for (const row of due) {
    if (!isRetryable(row.status)) continue;

    try {
      await sendMail({
        to: row.recipient,
        subject: row.subject,
        text: row.errorMessage ? undefined : undefined,
        // The original body is not stored, so a retry re-sends a generic notice
        // rather than pretending to reproduce it exactly.
        html: `<p>${row.subject}</p>`
      });

      await EmailLog.update({
        where: { id: row.id },
        data: { status: 'sent', nextAttemptAt: null, lastAttemptAt: new Date(), errorMessage: null }
      });
      sent += 1;
    } catch (error) {
      const attempt = Number(row.attemptCount || 1);
      if (attempt >= MAX_ATTEMPTS) givenUp += 1;

      await EmailLog.update({
        where: { id: row.id },
        data: {
          status: 'failed',
          attemptCount: attempt + 1,
          lastAttemptAt: new Date(),
          nextAttemptAt:
            attempt >= MAX_ATTEMPTS ? null : new Date(Date.now() + backoffMinutes(attempt) * 60 * 1000),
          errorMessage: String(error?.message || 'send failed').slice(0, 500)
        }
      }).catch(() => {});
      failed += 1;
    }
  }

  return { considered: due.length, sent, failed, givenUp };
};

module.exports = { scheduleRetry, dueRetries, runRetries, MAX_ATTEMPTS, backoffMinutes };
