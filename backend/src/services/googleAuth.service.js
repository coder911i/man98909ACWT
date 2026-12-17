const { OAuth2Client } = require('google-auth-library');
const config = require('../config/env');

// One client for the process; verifyIdToken is stateless and cheap to reuse.
const client = new OAuth2Client(config.GOOGLE_CLIENT_ID);

class GoogleAuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.name = 'GoogleAuthError';
    this.status = status;
  }
}

/**
 * Verifies the ID token that Google Identity Services hands to the browser and
 * returns the identity it actually vouches for.
 *
 * The audience check is the part that matters: without it a token minted for
 * any other Google app would be accepted here.
 */
const verifyGoogleCredential = async (credential) => {
  if (!config.GOOGLE_CLIENT_ID) {
    throw new GoogleAuthError('Google sign-in is not configured on the server', 503);
  }
  if (!credential || typeof credential !== 'string') {
    throw new GoogleAuthError('Google credential is required', 400);
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: config.GOOGLE_CLIENT_ID
    });
    payload = ticket.getPayload();
  } catch {
    // Never surface the library's message: it can include the raw token.
    throw new GoogleAuthError('Could not verify the Google sign-in token', 401);
  }

  if (!payload || !payload.email) {
    throw new GoogleAuthError('Google did not return an email address', 401);
  }
  if (!payload.email_verified) {
    throw new GoogleAuthError('Your Google email is not verified', 401);
  }

  return {
    email: String(payload.email).toLowerCase(),
    name: payload.name || String(payload.email).split('@')[0],
    googleId: payload.sub,
    picture: payload.picture || null
  };
};

module.exports = { verifyGoogleCredential, GoogleAuthError };
