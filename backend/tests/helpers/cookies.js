// supertest has no built-in cookie jar — pull the refresh_token value out
// of a Set-Cookie response header so it can be replayed on the next
// request, the way a browser would.
const extractCookie = (res, name) => {
  const setCookie = res.headers['set-cookie'];
  if (!setCookie) return null;

  const line = setCookie.find((c) => c.startsWith(`${name}=`));
  if (!line) return null;

  return line.split(';')[0];
};

module.exports = { extractCookie };
