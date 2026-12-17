jest.mock('../src/services/shiprocket.service', () => ({ checkServiceability: jest.fn() }));

const shiprocket = require('../src/services/shiprocket.service');
const { checkDelivery, windowFor, clearCache } = require('../src/services/delivery.service');

const settings = { deliveryMinDays: 4, deliveryMaxDays: 6, unserviceablePincodes: ['560001'] };

beforeEach(() => {
  jest.clearAllMocks();
  clearCache();
  shiprocket.checkServiceability.mockResolvedValue(null);
});

describe('checkDelivery', () => {
  it('uses the admin delivery window when no courier answers', async () => {
    // PRD H6.10: freight and courier travel with the answer. Null here because no
    // courier quoted anything — a different fact from "free delivery".
    expect(await checkDelivery('110001', settings)).toEqual({
      serviceable: true, minDays: 4, maxDays: 6, source: 'settings',
      freight: null, courier: null
    });
  });

  it('a blocked PIN is never served, and the courier is not even asked', async () => {
    const result = await checkDelivery('560001', settings);
    expect(result).toMatchObject({ serviceable: false, reason: 'blocked' });
    expect(shiprocket.checkServiceability).not.toHaveBeenCalled();
  });

  it('takes the courier number of days when Shiprocket answers', async () => {
    shiprocket.checkServiceability.mockResolvedValue({ serviceable: true, minDays: 2, maxDays: 5 });
    expect(await checkDelivery('110001', settings)).toEqual({
      serviceable: true, minDays: 2, maxDays: 5, source: 'shiprocket',
      freight: null, codCharge: null, courier: null
    });
  });

  it('fills in a missing number from the settings, and never ends before it starts', async () => {
    shiprocket.checkServiceability.mockResolvedValue({ serviceable: true, minDays: 3, maxDays: null });
    expect(await checkDelivery('110001', settings)).toMatchObject({ minDays: 3, maxDays: 6 });
    clearCache();
    shiprocket.checkServiceability.mockResolvedValue({ serviceable: true, minDays: 9, maxDays: 7 });
    expect(await checkDelivery('110001', settings)).toMatchObject({ minDays: 9, maxDays: 9 });
  });

  it('a PIN no courier serves is not serviceable', async () => {
    shiprocket.checkServiceability.mockResolvedValue({ serviceable: false, minDays: null, maxDays: null });
    expect(await checkDelivery('110001', settings)).toMatchObject({ serviceable: false, reason: 'courier' });
  });

  it('a courier outage never blocks a customer: it falls back to the settings', async () => {
    shiprocket.checkServiceability.mockRejectedValue(new Error('503'));
    expect(await checkDelivery('110001', settings)).toMatchObject({ serviceable: true, source: 'settings' });
  });

  it('a courier that takes too long is given up on, not waited for', async () => {
    jest.useFakeTimers();
    shiprocket.checkServiceability.mockReturnValue(new Promise(() => {})); // never answers
    const pending = checkDelivery('110001', settings);
    await jest.advanceTimersByTimeAsync(4000);
    expect(await pending).toMatchObject({ serviceable: true, source: 'settings' });
    jest.useRealTimers();
  });

  it('remembers a real answer for a while, but not a failure', async () => {
    shiprocket.checkServiceability.mockResolvedValue({ serviceable: true, minDays: 2, maxDays: 3 });
    await checkDelivery('110001', settings);
    await checkDelivery('110001', settings);
    expect(shiprocket.checkServiceability).toHaveBeenCalledTimes(1);

    shiprocket.checkServiceability.mockClear();
    shiprocket.checkServiceability.mockRejectedValue(new Error('down'));
    await checkDelivery('400001', settings);
    await checkDelivery('400001', settings);
    expect(shiprocket.checkServiceability).toHaveBeenCalledTimes(2); // asked again next time
  });

  it('asks separately about Cash on Delivery', async () => {
    shiprocket.checkServiceability.mockResolvedValue({ serviceable: true, minDays: 2, maxDays: 3 });
    await checkDelivery('110001', settings, { cod: true });
    await checkDelivery('110001', settings, { cod: false });
    expect(shiprocket.checkServiceability.mock.calls.map((c) => c[1])).toEqual([{ cod: true }, { cod: false }]);
  });
});

describe('windowFor', () => {
  it('turns a result into calendar dates from the order time', () => {
    const w = windowFor({ minDays: 2, maxDays: 3 }, settings, new Date('2026-10-01T00:00:00Z'));
    expect([w.from.toISOString(), w.to.toISOString()]).toEqual(['2026-10-03T00:00:00.000Z', '2026-10-04T00:00:00.000Z']);
  });
});
