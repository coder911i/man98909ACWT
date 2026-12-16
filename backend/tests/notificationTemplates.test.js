const mockModels = require('./helpers/mockModels');
const config = require('../src/config/env');

const originalConfig = { ...config };
const configure = (over = {}) => Object.assign(config, over);

/**
 * PRD H3.9 — notification templates an admin can edit without a deploy.
 *
 * The shipped wording stays as the fallback, so an install that never touches the
 * template table behaves exactly as before. These tests pin that boundary.
 */

/**
 * Fresh module per test: the template cache lives at module scope, and so does
 * the config the driver is read from.
 *
 * resetModules() gives us a brand-new config object, so the driver has to be set
 * on *that* one. Setting it on the config captured at the top of the file was the
 * reason every message came back skipped.
 */
const loadMessaging = (templates) => {
  jest.resetModules();

  // eslint-disable-next-line global-require
  const freshConfig = require('../src/config/env');
  Object.assign(freshConfig, originalConfig, { MESSAGING_DRIVER: 'console', NODE_ENV: 'development' });

  // eslint-disable-next-line global-require
  const freshMockModels = require('./helpers/mockModels');
  freshMockModels.__reset();
  freshMockModels.StoreSettings.findUnique = jest.fn(async () => ({
    messageTemplates: templates === null ? null : JSON.stringify(templates)
  }));

  // eslint-disable-next-line global-require
  return require('../src/services/messaging.service');
};

const capture = async (fn) => {
  const logs = [];
  const spy = jest.spyOn(console, 'log').mockImplementation((...args) => logs.push(args.join(' ')));
  try {
    await fn();
  } finally {
    spy.mockRestore();
  }
  return logs.join('\n');
};

beforeEach(() => {
  Object.assign(config, originalConfig);
  configure({ MESSAGING_DRIVER: 'console', NODE_ENV: 'development' });
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
});

afterAll(() => Object.assign(config, originalConfig));

describe('notification templates (PRD H3.9)', () => {
  it('uses the shipped copy when no template is saved', async () => {
    const messaging = loadMessaging(null);
    const out = await capture(() =>
      messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['A-1', 'Shipped'])
    );
    expect(out).toContain('Order A-1');
    expect(out).toContain('Shipped');
  });

  it('uses an admin template when one is saved, filling its placeholders', async () => {
    const messaging = loadMessaging({ ORDER_STATUS: 'Namaste! Order {number} is now {status}.' });
    const out = await capture(() =>
      messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['A-9', 'Packed'])
    );
    expect(out).toContain('Namaste! Order A-9 is now Packed.');
  });

  it('falls back when the stored template JSON is malformed', async () => {
    const messaging = loadMessaging(null);
    // Now make the stored value unparseable, past the loader's JSON.stringify.
    mockModels.StoreSettings.findUnique = jest.fn(async () => ({ messageTemplates: '{not json' }));

    const out = await capture(() =>
      messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['B-2', 'Delivered'])
    );
    // The shipped wording, not an empty or broken message.
    expect(out).toContain('Order B-2');
    expect(out).toContain('Delivered');
  });

  it('leaves an unknown placeholder untouched rather than printing undefined', async () => {
    const messaging = loadMessaging({ ORDER_STATUS: 'Order {number} {nonsense} {status}' });
    const out = await capture(() =>
      messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['C-3', 'Placed'])
    );
    expect(out).toContain('C-3');
    expect(out).toContain('{nonsense}');
    expect(out).not.toContain('undefined');
  });

  it('an admin template cannot inject code — placeholders are substituted, not compiled', async () => {
    const messaging = loadMessaging({ ORDER_STATUS: 'Order {number} <script>x</script>' });
    const out = await capture(() =>
      messaging.sendMessage(messaging.TYPES.ORDER_STATUS, '9876543210', ['D-4', 'Placed'])
    );
    // The literal text is sent as-is; nothing is evaluated.
    expect(out).toContain('<script>x</script>');
    expect(out).toContain('D-4');
  });
});
