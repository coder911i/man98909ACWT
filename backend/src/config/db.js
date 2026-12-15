const os = require('os');

// The query engine's tokio runtime starts one worker thread per CPU core
// of the *machine* by default. On the 64-core shared production host that
// is 70+ threads inside this Node process, which runs into the account's
// thread/process limit ("PANIC: timer has gone away"). The engine reads
// this when it starts, so it must be set before Prisma is loaded.
if (!process.env.TOKIO_WORKER_THREADS) {
  process.env.TOKIO_WORKER_THREADS = '2';
}

const { PrismaClient } = require('@prisma/client');
const { isEngineFailure, isEnginePanic, isSafeToRetry, lastLine } = require('../utils/prismaEngine');

let databaseUrl = process.env.DATABASE_URL;

// Prisma's default pool size is also derived from the CPU count
// (cores * 2 + 1); keep it small unless the URL sets its own.
if (databaseUrl && !/[?&]connection_limit=/.test(databaseUrl)) {
  databaseUrl += `${databaseUrl.includes('?') ? '&' : '?'}connection_limit=5`;
}

// Dynamically construct database URL if separate DB parameters are provided
if (process.env.DB_USER && process.env.DB_PASS) {
  const encodedPassword = encodeURIComponent(process.env.DB_PASS);
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '3306';
  const name = process.env.DB_NAME || 'u944569213_data_dev_astro';
  databaseUrl = `mysql://${process.env.DB_USER}:${encodedPassword}@${host}:${port}/${name}?connection_limit=5&pool_timeout=15&connect_timeout=15`;
}

let basePrisma;

const clientOptions = {};
if (databaseUrl) {
  clientOptions.datasources = {
    db: {
      url: databaseUrl,
    },
  };
}

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  basePrisma = new PrismaClient(clientOptions);
} else {
  // In development, use a global variable to prevent multiple client instances during hot-reloads
  if (!global.prisma) {
    global.prisma = new PrismaClient({
      ...clientOptions,
      log: ['query', 'info', 'warn', 'error'],
    });
  }
  basePrisma = global.prisma;
}

/* ------------------------------------------------------------------
 * Query-engine self-healing
 *
 * Engine-level failures (as opposed to ordinary query errors):
 *   - connection-type failures (engine unreachable / restarted, mainly
 *     with engineType "binary"): reconnect ($disconnect + $connect brings
 *     up a fresh engine) and retry the query once — only when a retry
 *     can't double-apply a write;
 *   - a Rust panic: Prisma's client is unusable afterwards and needs a
 *     process restart.
 * If the engine can't be recovered, exit so the process manager restarts
 * the app (the manual fix), unless PRISMA_EXIT_ON_STUCK=false.
 * ------------------------------------------------------------------ */

const STUCK_FAILURE_LIMIT = 3;
const STUCK_WINDOW_MS = 60 * 1000;
const exitOnStuck = isProduction && process.env.PRISMA_EXIT_ON_STUCK !== 'false';

let currentAttempt = null; // { promise, counted }
let failureTimestamps = [];
let exiting = false;
let hostInfoLogged = false;

// Single-flight: concurrent failing requests share one reconnect attempt
const reconnectEngine = () => {
  if (!currentAttempt) {
    const attempt = { counted: false };
    attempt.promise = (async () => {
      const startedAt = Date.now();
      console.error('[prisma] Query engine unreachable - reconnecting...');
      try {
        await basePrisma.$disconnect();
      } catch (error) {
        // The engine is already gone; nothing to shut down
      }
      await basePrisma.$connect();
      console.warn(`[prisma] Query engine restarted in ${Date.now() - startedAt}ms`);
    })().finally(() => {
      if (currentAttempt === attempt) currentAttempt = null;
    });
    currentAttempt = attempt;
  }
  return currentAttempt;
};

/**
 * Why did the engine die? Prisma keeps the engine's stderr and exit status
 * internally but only surfaces a generic "look into the logs" message, so
 * print them (plus host limits context) ourselves.
 */
const logEngineDiagnostics = () => {
  try {
    const engine = basePrisma._engine || {};
    const child = engine.child;
    const stderr = String(engine.stderrLogs || '').trim();
    console.error(
      `[prisma] Engine diagnostics: exitCode=${child ? child.exitCode : 'n/a'} signal=${child ? child.signalCode : 'n/a'} ` +
      `TOKIO_WORKER_THREADS=${process.env.TOKIO_WORKER_THREADS}`
    );
    console.error(`[prisma] Engine stderr (tail): ${stderr ? stderr.slice(-1500) : '(empty)'}`);
    if (!hostInfoLogged) {
      hostInfoLogged = true;
      console.error(
        `[prisma] Host: ${os.platform()} ${os.release()} cpus=${os.cpus().length} ` +
        `mem=${Math.round(os.freemem() / 1048576)}/${Math.round(os.totalmem() / 1048576)}MB free ` +
        `node=${process.version} rss=${Math.round(process.memoryUsage().rss / 1048576)}MB`
      );
    }
  } catch (error) {
    console.error('[prisma] Could not read engine diagnostics:', error.message);
  }
};

// Counted once per reconnect attempt — a burst of concurrent requests
// failing on the same dead engine is one incident, not several.
const recordUnrecoveredFailure = (error, attempt) => {
  if (attempt) {
    if (attempt.counted) return;
    attempt.counted = true;
  }

  const now = Date.now();
  failureTimestamps = failureTimestamps.filter((t) => now - t < STUCK_WINDOW_MS);
  failureTimestamps.push(now);

  console.error(
    `[prisma] Query engine still failing after restart (${failureTimestamps.length}/${STUCK_FAILURE_LIMIT} in ${STUCK_WINDOW_MS / 1000}s): ${lastLine(error)}`
  );
  logEngineDiagnostics();

  if (failureTimestamps.length >= STUCK_FAILURE_LIMIT) {
    exitForRestart('Query engine cannot recover');
  }
};

const exitForRestart = (reason) => {
  if (!exitOnStuck || exiting) return;
  exiting = true;
  console.error(`[prisma] ${reason} - exiting so the process manager restarts the app.`);
  // Give the log line (and in-flight error responses) a moment to flush
  setTimeout(() => process.exit(1), 250).unref();
};

const prisma = basePrisma.$extends({
  name: 'engine-self-heal',
  query: {
    async $allOperations({ operation, args, query }) {
      try {
        return await query(args);
      } catch (error) {
        if (isEnginePanic(error)) {
          console.error(`[prisma] Query engine panicked: ${lastLine(error)}`);
          logEngineDiagnostics();
          exitForRestart('Query engine panicked (client unusable)');
          throw error;
        }

        if (!isEngineFailure(error)) throw error;

        const attempt = reconnectEngine();

        if (!isSafeToRetry(error, operation)) {
          // Can't replay this write, but the engine is still being brought
          // back for the next request
          attempt.promise.catch((reconnectError) => recordUnrecoveredFailure(reconnectError, attempt));
          throw error;
        }

        try {
          await attempt.promise;
          const result = await query(args);
          failureTimestamps = [];
          return result;
        } catch (retryError) {
          if (isEngineFailure(retryError)) recordUnrecoveredFailure(retryError, attempt);
          throw retryError;
        }
      }
    }
  }
});

module.exports = prisma;
