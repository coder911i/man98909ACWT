// For the admin media API calls, which resolve to { ok, success, message, data }.

/** Returns the result, or throws with the server's message when the call failed. */
export const ensureOk = (result, fallback) => {
  if (!result.ok || result.success === false) {
    throw new Error(result.message || fallback);
  }
  return result;
};

// fetch() (and our upload helper) fail with a TypeError when the server cannot be reached.
export const describeError = (error) =>
  error instanceof TypeError
    ? "Network error - please check your connection and try again."
    : error.message || "Something went wrong. Please try again.";
