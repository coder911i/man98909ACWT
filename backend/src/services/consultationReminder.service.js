const { ConsultationBooking } = require('../models');
const { sendMail } = require('../config/mailer');

/**
 * Consultation reminders (PRD H3.6).
 *
 * A customer who books a chart reading three weeks out will forget. The reminder
 * is the cheapest thing that reduces no-shows, and a no-show costs the consultant
 * the slot as well as the customer their money.
 *
 * Two rules keep this from becoming noise:
 *   - only `paid` bookings are reminded. A `pending_payment` booking is not a
 *     session yet, and reminding someone to attend something they have not paid
 *     for reads as a mistake.
 *   - each booking is reminded once. The column is written before the send, so a
 *     crash mid-send does not produce a second email on the next run.
 */

/** How far ahead to look. 24 hours is the window a person can still act on. */
const REMINDER_WINDOW_HOURS = 24;

const dueReminders = async ({ now = new Date(), hours = REMINDER_WINDOW_HOURS } = {}) => {
  const until = new Date(now.getTime() + hours * 60 * 60 * 1000);

  return ConsultationBooking.findMany({
    where: {
      status: 'paid',
      reminderSentAt: null,
      slotStart: { gt: now, lte: until }
    },
    orderBy: { slotStart: 'asc' },
    take: 100
  });
};

const formatSlot = (date) =>
  new Date(date).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata'
  });

/**
 * Send the reminders that are due.
 *
 * Returns a summary rather than throwing: a scheduled job that throws tells an
 * operator nothing about how far it got.
 */
const runReminders = async ({ now = new Date(), hours = REMINDER_WINDOW_HOURS } = {}) => {
  const due = await dueReminders({ now, hours });

  let sent = 0;
  let failed = 0;

  for (const booking of due) {
    // Claim the row first. If the send then fails, the timestamp is rolled back
    // so the next run tries again rather than silently dropping the reminder.
    const claimed = await ConsultationBooking.updateMany({
      where: { id: booking.id, reminderSentAt: null },
      data: { reminderSentAt: new Date() }
    }).catch(() => ({ count: 0 }));

    if (!claimed || claimed.count === 0) continue; // another run took it

    try {
      await sendMail({
        to: booking.customerEmail,
        subject: `Reminder: your consultation on ${formatSlot(booking.slotStart)}`,
        html: `
          <p>Hello ${booking.customerName || 'there'},</p>
          <p>This is a reminder of your consultation on
             <strong>${formatSlot(booking.slotStart)}</strong>.</p>
          <p>Booking reference: ${booking.ref}</p>
          <p>If you can no longer attend, please reschedule or cancel from your account.</p>
        `
      });
      sent += 1;
    } catch (error) {
      // Roll the claim back so the reminder is retried, not lost.
      await ConsultationBooking.updateMany({
        where: { id: booking.id },
        data: { reminderSentAt: null }
      }).catch(() => {});
      failed += 1;
    }
  }

  return { considered: due.length, sent, failed };
};

module.exports = { runReminders, dueReminders, REMINDER_WINDOW_HOURS };
