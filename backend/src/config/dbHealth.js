const prisma = require('./db');
const { lastLine } = require('../utils/prismaEngine');

/**
 * Lightweight database round-trip for health checks. Never throws;
 * bounded by `timeoutMs` so a hung query engine can't hang the health
 * endpoint too.
 */
const checkDatabase = async (timeoutMs = 3000) => {
  const startedAt = Date.now();
  let timer;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Database check timed out after ${timeoutMs}ms`)), timeoutMs);
      })
    ]);
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return { ok: false, error: lastLine(error) };
  } finally {
    clearTimeout(timer);
  }
};

module.exports = { checkDatabase };
