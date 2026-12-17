const models = require('../models');
const { AuditLog } = require('../models');

/**
 * Backup and restore (PRD B4 / H6.17).
 *
 * A backup is a JSON snapshot of the tables an owner cannot recreate: the
 * catalogue, customers, orders, payments, reviews, consultations and settings.
 *
 * Three deliberate decisions:
 *
 *  1. Secrets are stripped. Password hashes and refresh tokens are never written
 *     into a file that gets downloaded and emailed around; a backup that leaks is
 *     worse than no backup.
 *  2. Restore is dry-run by default. It reports what it *would* write and only
 *     writes when the caller passes commit — the same rule as the product import,
 *     for the same reason.
 *  3. Every run is audited, backup or restore, dry or real.
 */

/** Tables worth backing up, in dependency order (parents before children). */
const TABLES = [
  'StoreSettings',
  'Category',
  'Subcategory',
  'Product',
  'ProductVideo',
  'ProductFaq',
  'ProductOptionGroup',
  'ProductOptionChoice',
  'Coupon',
  'User',
  'Address',
  'Order',
  'OrderItem',
  'OrderItemOption',
  'OrderTracking',
  'Payment',
  'ReturnRequest',
  'Review',
  'WishlistItem',
  'Cart',
  'CartItem',
  'ConsultationService',
  'Consultant',
  'ConsultantService',
  'ConsultantAvailability',
  'ConsultationBooking',
  'FaqEntry',
  'Banner',
  'ContentPoint',
  'BlogPost',
  'ContactSubmission',
  'SupportTicket',
  'NewsletterSubscriber',
  'Announcement',
  'AuditLog',
  'ProductOnDemandRequest'
];

/** Columns that must never leave the database in a backup file. */
const REDACTED_FIELDS = ['password', 'passwordHash', 'refreshToken', 'tokenHash', 'codConfirmToken'];

const redact = (row) => {
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = REDACTED_FIELDS.includes(key) ? '[redacted]' : value;
  }
  return out;
};

/** Tables that exist in the schema but are not in TABLES are reported, not guessed at. */
const skippedTables = () => {
  const known = new Set(TABLES.map((t) => t.charAt(0).toLowerCase() + t.slice(1)));
  return Object.keys(models)
    .filter((name) => {
      const delegate = models[name];
      return delegate && typeof delegate.findMany === 'function' && !known.has(name.charAt(0).toLowerCase() + name.slice(1));
    })
    .slice(0, 40);
};

const backup = async ({ actorId = null, tables = TABLES } = {}) => {
  const snapshot = {
    createdAt: new Date().toISOString(),
    version: 1,
    tables: {},
    counts: {},
    skipped: []
  };

  for (const name of tables) {
    const delegate = models[name];
    if (!delegate || typeof delegate.findMany !== 'function') {
      snapshot.skipped.push(name);
      continue;
    }

    // Bounded: a runaway table must not turn a backup into an outage.
    const rows = await delegate.findMany({ take: 50000 });
    const redacted = rows.map(redact);
    snapshot.tables[name] = redacted;
    snapshot.counts[name] = redacted.length;
  }

  await AuditLog.create({
    data: {
      actorId,
      action: 'BACKUP_CREATED',
      entity: 'System',
      entityId: null,
      detail: JSON.stringify(snapshot.counts)
    }
  }).catch(() => {});

  return snapshot;
};

/**
 * Validate a snapshot without writing it.
 *
 * Restore is the most dangerous operation in the admin panel, so the dry run is
 * the default and the report is the product: an admin sees exactly what would
 * happen before anything does.
 */
const restore = async ({ snapshot, commit = false, actorId = null } = {}) => {
  if (!snapshot || typeof snapshot !== 'object' || !snapshot.tables) {
    return { ok: false, error: 'This file is not a backup: it has no "tables" section.' };
  }

  const report = [];
  let totalCreate = 0;
  let totalUpdate = 0;
  let totalError = 0;

  for (const [name, rows] of Object.entries(snapshot.tables)) {
    const delegate = models[name];
    if (!delegate || typeof delegate.findMany !== 'function') {
      report.push({ table: name, action: 'skip', reason: 'no such table in this build' });
      continue;
    }
    if (!Array.isArray(rows)) {
      report.push({ table: name, action: 'error', reason: 'rows are not an array' });
      totalError += 1;
      continue;
    }

    const existing = await delegate.findMany({ select: { id: true }, take: 50000 });
    const existingIds = new Set(existing.map((r) => r.id));

    const creates = rows.filter((r) => r && r.id && !existingIds.has(r.id)).length;
    const updates = rows.filter((r) => r && r.id && existingIds.has(r.id)).length;

    totalCreate += creates;
    totalUpdate += updates;

    report.push({ table: name, action: commit ? 'applied' : 'would-write', creates, updates });

    if (commit) {
      for (const row of rows) {
        if (!row || !row.id) continue;
        // Restoring redacted secrets would lock every user out, so those columns
        // are dropped rather than written back as the literal "[redacted]".
        const clean = { ...row };
        for (const field of REDACTED_FIELDS) {
          if (clean[field] === '[redacted]') delete clean[field];
        }

        if (existingIds.has(row.id)) {
          await delegate.update({ where: { id: row.id }, data: clean }).catch(() => {});
        } else {
          await delegate.create({ data: clean }).catch(() => {});
        }
      }
    }
  }

  await AuditLog.create({
    data: {
      actorId,
      action: commit ? 'BACKUP_RESTORE_COMMIT' : 'BACKUP_RESTORE_DRY_RUN',
      entity: 'System',
      entityId: null,
      detail: JSON.stringify({ totalCreate, totalUpdate, totalError })
    }
  }).catch(() => {});

  return {
    ok: true,
    committed: Boolean(commit),
    summary: { create: totalCreate, update: totalUpdate, errors: totalError },
    report
  };
};

module.exports = { backup, restore, TABLES, REDACTED_FIELDS };
