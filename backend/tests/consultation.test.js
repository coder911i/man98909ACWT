const { _internals, isConsultationTxn } = require('../src/services/consultation.service');

const { slotsForDate, istToUtc, toIstDateString, weekdayOf } = _internals;

// 2026-10-05 is a Monday.
const consultant = {
  durationMinutes: 15,
  availability: [
    { weekday: 1, startTime: '10:00', endTime: '11:00' },
    { weekday: 1, startTime: '14:00', endTime: '14:30' }
  ]
};

describe('consultation slot generation', () => {
  const longAgo = new Date('2026-10-01T00:00:00Z');

  it('splits each weekly window into duration-sized slots', () => {
    const times = slotsForDate(consultant, '2026-10-05', new Set(), longAgo).map((s) => s.time);
    expect(times).toEqual(['10:00', '10:15', '10:30', '10:45', '14:00', '14:15']);
  });

  it('returns nothing on a weekday with no window', () => {
    expect(slotsForDate(consultant, '2026-10-06', new Set(), longAgo)).toHaveLength(0);
  });

  it('stores slots as UTC instants converted from IST', () => {
    expect(istToUtc('2026-10-05', '10:00').toISOString()).toBe('2026-10-05T04:30:00.000Z');
  });

  it('marks already-booked slots unavailable instead of dropping them', () => {
    const busy = new Set([istToUtc('2026-10-05', '10:15').toISOString()]);
    const slots = slotsForDate(consultant, '2026-10-05', busy, longAgo);
    expect(slots.find((s) => s.time === '10:15').available).toBe(false);
    expect(slots.find((s) => s.time === '10:30').available).toBe(true);
  });

  it('hides slots that start within the one-hour lead time', () => {
    const now = istToUtc('2026-10-05', '09:30');
    const times = slotsForDate(consultant, '2026-10-05', new Set(), now).map((s) => s.time);
    expect(times).toEqual(['10:30', '10:45', '14:00', '14:15']);
  });

  it('computes IST calendar dates and weekdays across the UTC day boundary', () => {
    expect(toIstDateString(new Date('2026-10-04T19:00:00Z'))).toBe('2026-10-05');
    expect(weekdayOf('2026-10-05')).toBe(1);
  });
});

describe('PayU postback routing', () => {
  it('recognises consultation transactions by their CON prefix only', () => {
    expect(isConsultationTxn('CON0123456789abcdef')).toBe(true);
    expect(isConsultationTxn('a1b2c3d4e5f60718293a')).toBe(false);
    expect(isConsultationTxn(undefined)).toBe(false);
  });
});
