/**
 * Classifying failures of Prisma's query-engine process (engineType =
 * "binary": the engine is a child process reached over HTTP on 127.0.0.1)
 * as opposed to ordinary query errors (constraint violations, bad input…).
 */

// The request never reached the engine — always safe to retry
const ENGINE_UNREACHABLE = /connect ECONNREFUSED 127\.0\.0\.1|Engine is not yet connected|Engine has already been stopped|Query engine is trying to restart/i;

// The engine died, possibly mid-query — only safe to retry reads
const ENGINE_DIED = /Query engine exited|Query engine process died|ECONNRESET|socket hang up/i;

// The engine crashed (Rust panic) — the client can't be reused afterwards
const ENGINE_PANIC = /PANIC|timer has gone away/;

const READ_OPERATIONS = new Set([
  'findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow',
  'findMany', 'count', 'aggregate', 'groupBy', '$queryRaw', '$queryRawUnsafe'
]);

const errorText = (error) => String((error && error.message) || error || '');

const isEnginePanic = (error) =>
  Boolean(error && (error.name === 'PrismaClientRustPanicError' || ENGINE_PANIC.test(errorText(error))));

const isEngineFailure = (error) => {
  const text = errorText(error);
  return ENGINE_UNREACHABLE.test(text) || ENGINE_DIED.test(text) || isEnginePanic(error);
};

const isSafeToRetry = (error, operation) => {
  const text = errorText(error);
  if (ENGINE_UNREACHABLE.test(text)) return true;
  return ENGINE_DIED.test(text) && READ_OPERATIONS.has(operation);
};

// Errors raised by Prisma itself (not e.g. an axios ECONNRESET from a
// payment/courier API call)
const isPrismaError = (error) =>
  Boolean(error && (error.clientVersion || /^PrismaClient/.test(error.name || '')));

// Last line of a (often multi-line) Prisma error message
const lastLine = (error) => errorText(error).split('\n').filter(Boolean).pop() || '';

module.exports = { isEngineFailure, isEnginePanic, isSafeToRetry, isPrismaError, lastLine };
