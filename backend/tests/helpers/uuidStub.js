// The real `uuid` package ships as ESM-only, which Jest's default
// (untransformed) node_modules handling can't `require()`. Nothing under
// test actually needs uuid's specific implementation — Node's built-in
// crypto.randomUUID produces an equivalent v4 UUID.
const crypto = require('crypto');

module.exports = { v4: () => crypto.randomUUID() };
