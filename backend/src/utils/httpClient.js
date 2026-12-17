/**
 * Outbound HTTP with a timeout and bounded retries (PRD Phase F).
 *
 * Every adapter that calls a third party needs the same three things, and each of
 * them is easy to get wrong once and then repeat:
 *
 *  1. A timeout. Without one, a stalled PayU or Shiprocket connection holds a
 *     request handler open until the platform kills it — one slow vendor becomes
 *     an outage of ours.
 *  2. Retries with backoff, and only for failures that are worth retrying. A 400
 *     is our bug; retrying it three times just makes the same mistake louder.
 *  3. A clear error carrying the status and a truncated body, so the log says what
 *     the vendor actually said instead of "fetch failed".
 */

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_RETRIES = 2;

/** Worth trying again: network failure, rate limit, or a vendor-side 5xx. */
const isRetryableStatus = (status) => status === 429 || (status >= 500 && status <= 599);

class HttpError extends Error {
  constructor(message, { status = null, body = '', url = '', attempts = 1 } = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
    this.url = url;
    this.attempts = attempts;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * fetch with a timeout, retries and a useful error.
 *
 * `retries` is the number of EXTRA attempts, so the default of 2 means at most
 * three calls.
 */
const request = async (url, options = {}, { timeoutMs = DEFAULT_TIMEOUT_MS, retries = DEFAULT_RETRIES } = {}) => {
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);

      if (!response.ok) {
        const body = await response.text().catch(() => '');

        // A 4xx is our mistake; repeating it changes nothing.
        if (!isRetryableStatus(response.status) || attempt === retries) {
          throw new HttpError(
            `${options.method || 'GET'} ${url} failed with ${response.status}`,
            { status: response.status, body: body.slice(0, 500), url, attempts: attempt + 1 }
          );
        }

        lastError = new HttpError(`Retryable ${response.status}`, {
          status: response.status, body: body.slice(0, 500), url, attempts: attempt + 1
        });
      } else {
        return response;
      }
    } catch (error) {
      clearTimeout(timer);

      if (error instanceof HttpError) {
        // Already decided above whether this one is worth retrying.
        if (!isRetryableStatus(error.status) || attempt === retries) throw error;
        lastError = error;
      } else {
        const aborted = error?.name === 'AbortError';
        lastError = new HttpError(
          aborted ? `${url} timed out after ${timeoutMs}ms` : `${url} failed: ${error?.message || 'network error'}`,
          { url, attempts: attempt + 1 }
        );
        // A timeout or a network blip is exactly what a retry is for.
        if (attempt === retries) throw lastError;
      }
    }

    // 250ms, 500ms, 1s — long enough to let a rate limit breathe, short enough
    // that a checkout is not left waiting.
    await sleep(250 * 2 ** attempt);
  }

  throw lastError || new HttpError(`${url} failed`, { url });
};

module.exports = { request, HttpError, isRetryableStatus, DEFAULT_TIMEOUT_MS, DEFAULT_RETRIES };
