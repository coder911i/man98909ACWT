import React, { useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { useStore } from '../context/StoreContext';
import { StudioSettings } from '../types/store';

export const AdminSettingsPage: React.FC = () => {
  const {
    adminRole,
    settings,
    updateSettings,
    auditLog,
    lastBackupAt,
    exportBackupJson,
    restoreBackupJson,
    resetDemoData,
    navigate,
  } = useStore();

  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [restoreJsonText, setRestoreJsonText] = useState('');

  if (adminRole === 'Support Staff') {
    return (
      <AdminLayout
        title="Access Restricted — Owner Only"
        subtitle="Role-based access control (PRD Section 02 & 14)"
      >
        <section className="rounded-xl bg-light-surface border border-error/40 p-8 max-w-xl flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-error">Website Settings &amp; Backups Restricted</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Support / Operations Staff accounts can process orders, tickets, and consultation bookings, and do not have
            access to statutory GST configuration, notification credentials, or JSON database backups.
          </p>
          <button
            type="button"
            onClick={() => navigate('admin-dashboard')}
            className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-sm self-start"
          >
            Return to Dashboard
          </button>
        </section>
      </AdminLayout>
    );
  }

  const handleSave = () => {
    updateSettings(draft);
    setSavedNotice('Settings, GSTIN & notification templates saved and synced across invoices.');
    setTimeout(() => setSavedNotice(null), 4000);
  };

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astro-logical-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSavedNotice('Full store backup JSON exported.');
  };

  const handleRestore = () => {
    if (!restoreJsonText.trim()) return;
    const ok = restoreBackupJson(restoreJsonText);
    setSavedNotice(ok ? 'Backup JSON restored successfully.' : 'Invalid backup JSON payload.');
    if (ok) setRestoreJsonText('');
  };

  return (
    <AdminLayout
      title="Website Settings, Notification Templates & Backups"
      subtitle="General GST/legal config, DLT/WhatsApp message templates, JSON backup/restore & security audit trail"
      headerActions={
        <button
          type="button"
          onClick={handleSave}
          className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg hover:bg-light-secondary whitespace-nowrap"
        >
          Save Settings
        </button>
      }
    >
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 flex flex-col gap-6">
          <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-on-surface">Business, GST &amp; Fulfillment Config</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Legal Business Name (GST Invoices)</span>
                <input
                  type="text"
                  value={draft.businessLegalName}
                  onChange={(e) => setDraft({ ...draft, businessLegalName: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">GSTIN</span>
                <input
                  type="text"
                  value={draft.gstin}
                  onChange={(e) => setDraft({ ...draft, gstin: e.target.value.toUpperCase() })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Default GST %</span>
                <input
                  type="number"
                  value={draft.defaultGstPercent}
                  onChange={(e) => setDraft({ ...draft, defaultGstPercent: Number(e.target.value) || 3 })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">India Shipping SLA</span>
                <input
                  type="text"
                  value={draft.shippingSla}
                  onChange={(e) => setDraft({ ...draft, shippingSla: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Support Email</span>
                <input
                  type="email"
                  value={draft.supportEmail}
                  onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Support Phone</span>
                <input
                  type="tel"
                  value={draft.supportPhone}
                  onChange={(e) => setDraft({ ...draft, supportPhone: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Studio Dispatch &amp; Office Address</span>
              <input
                type="text"
                value={draft.dispatchAddress}
                onChange={(e) => setDraft({ ...draft, dispatchAddress: e.target.value })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>
          </section>

          <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-on-surface">
              Customer Notification Templates (Email / DLT SMS / Pre-approved WhatsApp)
            </h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Order Confirmation SMS (India DLT)</span>
              <input
                type="text"
                value={draft.notificationTemplates.orderConfirmSms}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notificationTemplates: { ...draft.notificationTemplates, orderConfirmSms: e.target.value },
                  })
                }
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">WhatsApp Shipped &amp; Tracking Alert</span>
              <input
                type="text"
                value={draft.notificationTemplates.whatsappDispatch}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notificationTemplates: { ...draft.notificationTemplates, whatsappDispatch: e.target.value },
                  })
                }
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Consultation Booking Reminder</span>
              <input
                type="text"
                value={draft.notificationTemplates.consultationReminder}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    notificationTemplates: { ...draft.notificationTemplates, consultationReminder: e.target.value },
                  })
                }
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </label>
            {savedNotice && <p className="font-mono text-mono-sm text-success">{savedNotice}</p>}
          </section>

          <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-title-lg text-light-on-surface">Security, Backup &amp; Restore Procedure</h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  Last backup recorded: {lastBackupAt}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm"
                >
                  Download Backup JSON
                </button>
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm"
                >
                  Reset Studio Seed
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={restoreJsonText}
                onChange={(e) => setRestoreJsonText(e.target.value)}
                placeholder="Paste exported JSON backup string to verify restore..."
                className="flex-1 rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <button
                type="button"
                onClick={handleRestore}
                className="rounded-full border border-light-primary text-light-primary px-4 py-2 font-label text-label-sm"
              >
                Restore JSON
              </button>
            </div>
          </section>
        </div>

        <section className="xl:col-span-5 rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-light-on-surface">Security &amp; Operations Audit Trail</h2>
          <div className="flex flex-col gap-3 font-body text-body-md max-h-[600px] overflow-y-auto">
            {auditLog.map((entry) => (
              <div key={entry.id} className="rounded-lg bg-light-surface-container-low p-3.5 flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-light-primary">{entry.timestamp}</span>
                <span className="text-light-on-surface-variant">{entry.action}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
};
