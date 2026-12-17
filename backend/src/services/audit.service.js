const { AuditLog } = require('../models');

// Anything whose key matches this never reaches the database, whatever the
// caller passed in. Defence in depth: call sites are already written to avoid
// these values, this catches the mistake.
const SENSITIVE_KEY = /pass|token|secret|authorization|cookie|salt|otp|cvv|card|api[-_]?key|credential/i;

// Metadata is context, not a payload: cap the depth, the array length and the
// serialised size so one careless caller cannot fill the table.
const MAX_DEPTH = 4;
const MAX_ARRAY = 50;
const MAX_METADATA_BYTES = 4000;
const REDACTED = '[redacted]';

const redact = (value, depth = 0) => {
  if (value === null || value === undefined) return value;
  if (depth > MAX_DEPTH) return '[truncated]';

  if (Array.isArray(value)) {
    const head = value.slice(0, MAX_ARRAY).map((item) => redact(item, depth + 1));
    return value.length > MAX_ARRAY ? [...head, `[${value.length - MAX_ARRAY} more]`] : head;
  }

  if (typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(item, depth + 1);
    }
    return out;
  }

  // A long free-text field is more likely to hold something we should not keep.
  if (typeof value === 'string' && value.length > 500) return `${value.slice(0, 500)}…`;
  return value;
};

/** Trims the serialised metadata so a single row stays small. */
const capMetadata = (metadata) => {
  if (metadata === undefined || metadata === null) return null;

  const safe = redact(metadata);
  if (JSON.stringify(safe).length <= MAX_METADATA_BYTES) return safe;

  return { truncated: true, preview: JSON.stringify(safe).slice(0, MAX_METADATA_BYTES) };
};

const requestContext = (req) => ({
  ipAddress: (req && (req.ip || (req.headers && req.headers['x-forwarded-for']))) || null,
  userAgent: (req && req.headers && req.headers['user-agent']) || null
});

/**
 * Builds the row for an audit entry without writing it.
 *
 * Callers that already run inside a transaction should push this into their
 * `$transaction([...])` so the change and its record commit together.
 */
const buildAuditData = ({ actor, action, entityType, entityId = null, metadata = null, req = null }) => {
  if (!action || !entityType) {
    throw new Error('audit: action and entityType are required');
  }

  const context = requestContext(req);

  return {
    actorId: actor && actor.id ? String(actor.id) : null,
    actorEmail: actor && actor.email ? String(actor.email).slice(0, 190) : null,
    action: String(action).slice(0, 60),
    entityType: String(entityType).slice(0, 40),
    entityId: entityId === null || entityId === undefined ? null : String(entityId).slice(0, 64),
    metadata: capMetadata(metadata),
    ipAddress: context.ipAddress ? String(context.ipAddress).slice(0, 45) : null,
    userAgent: context.userAgent ? String(context.userAgent).slice(0, 255) : null
  };
};

/**
 * Writes one audit row.
 *
 * Never throws: a failure to record must not fail the business operation the
 * admin actually asked for. The failure is reported on the returned result so
 * the caller can decide what to do.
 */
const recordAudit = async (entry) => {
  try {
    const data = buildAuditData(entry);
    const row = await AuditLog.create({ data });
    return { recorded: true, id: row && row.id };
  } catch (error) {
    return { recorded: false, error: error && error.message };
  }
};

module.exports = {
  buildAuditData,
  recordAudit,
  redact,
  SENSITIVE_KEY,
  MAX_METADATA_BYTES
};
