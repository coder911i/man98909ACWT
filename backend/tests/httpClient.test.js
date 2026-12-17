const { request, HttpError, isRetryableStatus } = require('../src/utils/httpClient');

/**
 * PRD Phase F — adapters need a timeout and bounded retries.
 *
 * Each of these is easy to get wrong once and then repeat in every adapter, which
 * is why it lives in one place and is tested once.
 */

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => JSON.stringify(body),
  json: async () => body
});

beforeEach(() => {
  global.fetch = jest.fn();
});

describe('isRetryableStatus', () => {
  it('retries 429 and 5xx, and nothing else', () => {
    expect(isRetryableStatus(429)).toBe(true);
    expect(isRetryableStatus(500)).toBe(true);
    expect(isRetryableStatus(503)).toBe(true);
    // Our own mistake — repeating it changes nothing.
    expect(isRetryableStatus(400)).toBe(false);
    expect(isRetryableStatus(401)).toBe(false);
    expect(isRetryableStatus(404)).toBe(false);
    expect(isRetryableStatus(200)).toBe(false);
  });
});

describe('request', () => {
  it('returns the response when the call succeeds first time', async () => {
    global.fetch.mockResolvedValueOnce(jsonResponse({ ok: true }));
    const response = await request('https://api.example/x');
    expect(response.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('retries a 500 and succeeds on the next attempt', async () => {
    global.fetch
      .mockResolvedValueOnce(jsonResponse({ error: 'boom' }, 500))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    const response = await request('https://api.example/x', {}, { retries: 2 });
    expect(response.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('does NOT retry a 400 — that is our bug, not a blip', async () => {
    global.fetch.mockResolvedValue(jsonResponse({ error: 'bad request' }, 400));

    await expect(request('https://api.example/x', {}, { retries: 2 })).rejects.toThrow(HttpError);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('gives up after the retry budget and carries the status', async () => {
    global.fetch.mockResolvedValue(jsonResponse({ error: 'down' }, 503));

    let caught;
    try {
      await request('https://api.example/x', {}, { retries: 1 });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(HttpError);
    expect(caught.status).toBe(503);
    // retries: 1 means at most two calls.
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('aborts a stalled call instead of holding the handler open', async () => {
    global.fetch.mockImplementation((url, { signal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        });
      })
    );

    let caught;
    try {
      await request('https://api.example/slow', {}, { timeoutMs: 30, retries: 0 });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(HttpError);
    expect(caught.message).toMatch(/timed out/i);
  });

  it('carries a truncated body so the log says what the vendor said', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => 'x'.repeat(2000)
    });

    let caught;
    try {
      await request('https://api.example/x', {}, { retries: 0 });
    } catch (error) {
      caught = error;
    }

    expect(caught.body.length).toBeLessThanOrEqual(500);
  });

  it('retries a network failure', async () => {
    global.fetch
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    const response = await request('https://api.example/x', {}, { retries: 1 });
    expect(response.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});
