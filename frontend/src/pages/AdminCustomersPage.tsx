import React, { useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { ConsultationBooking, ProductOnDemandRequest } from '../types/store';

export const AdminCustomersPage: React.FC = () => {
  const {
    customers,
    reviews,
    moderateReview,
    consultations,
    consultationServices,
    blockedDates,
    updateConsultationService,
    toggleBlockedDate,
    updateConsultationStatus,
    podRequests,
    quotePodRequest,
    tickets,
    replySupportTicket,
  } = useStore();

  const [view, setView] = useState<'customers' | 'reviews' | 'consultations' | 'pod_tickets'>('customers');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [newBlockedDate, setNewBlockedDate] = useState('2026-12-31');
  const [podQuoteDrafts, setPodQuoteDrafts] = useState<Record<string, { price: string; timeline: string; notes: string }>>({});
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  const pendingRevCount = reviews.filter((r) => r.status === 'Pending').length;

  const exportCustomersCsv = () => {
    const rows = [
      ['ID', 'Name', 'Email', 'Phone', 'City', 'Orders', 'LTV INR', 'Tier'],
      ...customers.map((c) => [c.id, `"${c.name}"`, c.email, c.phone, c.city, String(c.ordersCount), String(c.lifetimeValue), c.tier]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astro-logical-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout
      title="Customers, Reviews, Consultations & Support"
      subtitle="Customer directory, real-review moderation, Vaidik bookings, PoD quotes & support tickets"
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCustomersCsv}
            className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
          >
            Export Customers CSV
          </button>
        </div>
      }
    >
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3">
        {[
          { id: 'customers' as const, label: `Customers (${customers.length})` },
          { id: 'reviews' as const, label: `Reviews Moderation (${pendingRevCount} pending)` },
          { id: 'consultations' as const, label: `Consultations & Slots (${consultations.length})` },
          { id: 'pod_tickets' as const, label: `PoD (${podRequests.length}) & Tickets (${tickets.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setView(t.id)}
            className={`rounded-full px-4 py-2 font-label text-label-sm whitespace-nowrap ${
              view === t.id
                ? 'bg-light-primary text-light-on-primary'
                : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Customers */}
      {view === 'customers' && (
        <section className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                  <th className="py-3 px-6">Customer</th>
                  <th className="py-3 px-6">Contact</th>
                  <th className="py-3 px-6">City</th>
                  <th className="py-3 px-6">Orders</th>
                  <th className="py-3 px-6">Lifetime Value</th>
                  <th className="py-3 px-6">Tier</th>
                </tr>
              </thead>
              <tbody className="font-body text-body-md divide-y divide-light-outline-variant">
                {customers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-light-surface-container-low/50">
                    <td className="py-3.5 px-6 font-title text-title-md">{cust.name}</td>
                    <td className="py-3.5 px-6 font-mono text-mono-sm text-light-on-surface-variant">
                      {cust.email} · {cust.phone}
                    </td>
                    <td className="py-3.5 px-6">{cust.city}</td>
                    <td className="py-3.5 px-6 font-mono tabular-nums">{cust.ordersCount}</td>
                    <td className="py-3.5 px-6 font-mono tabular-nums">{formatINR(cust.lifetimeValue)}</td>
                    <td className="py-3.5 px-6">
                      <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-3 py-1 font-label text-label-sm whitespace-nowrap">
                        {cust.tier}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 2: Review Moderation with Reply & Feature Toggle */}
      {view === 'reviews' && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {reviews.map((rev) => (
            <article key={rev.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-title text-title-md">{rev.customerName}</span>
                  {rev.verifiedPurchase && (
                    <span className="ml-2 rounded-full bg-success/15 text-success px-2 py-0.5 font-label text-label-sm">
                      Verified Purchase
                    </span>
                  )}
                </div>
                <span className="font-mono text-mono-sm text-light-primary">{rev.rating}</span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">“{rev.comment}”</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyDrafts[rev.id] ?? rev.adminReply ?? ''}
                  onChange={(e) => setReplyDrafts({ ...replyDrafts, [rev.id]: e.target.value })}
                  placeholder="Write official studio reply..."
                  className="flex-1 rounded-md border border-light-outline-variant px-3 py-1.5 font-body text-body-md"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => moderateReview(rev.id, 'Approved', replyDrafts[rev.id] ?? rev.adminReply, rev.featuredOnHome)}
                    className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
                  >
                    Approve &amp; Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateReview(rev.id, 'Flagged', replyDrafts[rev.id] ?? rev.adminReply, false)}
                    className="rounded-full border border-error text-error px-3 py-1.5 font-label text-label-sm"
                  >
                    Flag / Hide
                  </button>
                </div>
                <label className="flex items-center gap-1.5 font-label text-label-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(rev.featuredOnHome)}
                    onChange={(e) => moderateReview(rev.id, 'Approved', rev.adminReply, e.target.checked)}
                  />
                  <span>Feature on Home</span>
                </label>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Tab 3: Consultations, Service Pricing & Blocked Dates */}
      {view === 'consultations' && (
        <div className="flex flex-col gap-6">
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {consultationServices.map((svc) => (
              <div key={svc.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-title text-title-md">{svc.id}</span>
                  <button
                    type="button"
                    onClick={() => updateConsultationService({ ...svc, visible: !svc.visible })}
                    className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${svc.visible ? 'bg-success/15 text-success' : 'bg-error/10 text-error'}`}
                  >
                    {svc.visible ? 'Visible' : 'Hidden'}
                  </button>
                </div>
                <label className="flex items-center gap-2 font-mono text-mono-sm">
                  <span>Fee INR:</span>
                  <input
                    type="number"
                    value={svc.price}
                    onChange={(e) => updateConsultationService({ ...svc, price: Number(e.target.value) || 0 })}
                    className="w-24 rounded border border-light-outline-variant px-2 py-1"
                  />
                </label>
              </div>
            ))}
          </section>

          <section className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-title text-title-lg">Blocked Calendar Dates</h2>
              <div className="flex flex-wrap gap-2 mt-2">
                {blockedDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleBlockedDate(d)}
                    className="rounded-full bg-error/10 text-error px-3 py-1 font-mono text-mono-sm"
                  >
                    {d} ×
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={newBlockedDate}
                onChange={(e) => setNewBlockedDate(e.target.value)}
                className="rounded-md border border-light-outline-variant px-3 py-1.5 font-mono text-mono-sm"
              />
              <button
                type="button"
                onClick={() => toggleBlockedDate(newBlockedDate)}
                className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
              >
                Block Date
              </button>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {consultations.map((b) => (
              <article key={b.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-light-primary">{b.id} · {b.service}</span>
                  <select
                    value={b.status}
                    onChange={(e) => updateConsultationStatus(b.id, e.target.value as ConsultationBooking['status'])}
                    className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1 font-label text-label-sm"
                  >
                    {(['Confirmed', 'Pending Admin Review', 'Rescheduled', 'Completed', 'Cancelled'] as const).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <p className="font-title text-title-md">{b.customerName} ({b.customerPhone})</p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant">
                  {b.date} · {b.slotLabel} · {b.mode} · {b.consultantName}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Birth: {b.birthDetails.birthDate} {b.birthDetails.birthTime} ({b.birthDetails.birthPlace}) — Query: “{b.birthDetails.question}”
                </p>
              </article>
            ))}
          </section>
        </div>
      )}

      {/* Tab 4: Product on Demand Quotes & Support Tickets */}
      {view === 'pod_tickets' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <section className="flex flex-col gap-4">
            <h2 className="font-headline text-headline-md">Product on Demand Requests</h2>
            {podRequests.map((req) => {
              const draft = podQuoteDrafts[req.id] ?? {
                price: String(req.quotedPrice ?? 4500),
                timeline: req.estimatedTimeline ?? '7–10 business days',
                notes: req.adminNotes ?? '',
              };
              return (
                <article key={req.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-3">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-mono-sm text-light-primary">{req.id} · {req.category}</span>
                    <span className="rounded-full bg-light-primary-container px-2.5 py-0.5 font-label text-label-sm">{req.status}</span>
                  </div>
                  <h3 className="font-title text-title-md">{req.productTitle}</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {req.customerName} ({req.phone}) · {req.sizeSpec} · Qty {req.quantity}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={draft.price}
                      onChange={(e) => setPodQuoteDrafts({ ...podQuoteDrafts, [req.id]: { ...draft, price: e.target.value } })}
                      placeholder="Quote INR"
                      className="rounded-md border border-light-outline-variant px-3 py-1.5 font-mono text-mono-sm"
                    />
                    <input
                      type="text"
                      value={draft.timeline}
                      onChange={(e) => setPodQuoteDrafts({ ...podQuoteDrafts, [req.id]: { ...draft, timeline: e.target.value } })}
                      placeholder="Timeline"
                      className="rounded-md border border-light-outline-variant px-3 py-1.5 font-body text-body-md"
                    />
                  </div>
                  <input
                    type="text"
                    value={draft.notes}
                    onChange={(e) => setPodQuoteDrafts({ ...podQuoteDrafts, [req.id]: { ...draft, notes: e.target.value } })}
                    placeholder="Admin notes / sourcing update..."
                    className="rounded-md border border-light-outline-variant px-3 py-1.5 font-body text-body-md"
                  />
                  <div className="flex gap-2">
                    {(['Quoted', 'Approved & In Production', 'Declined'] as ProductOnDemandRequest['status'][]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => quotePodRequest(req.id, Number(draft.price) || 0, draft.timeline, st, draft.notes)}
                        className="rounded-full border border-light-primary text-light-primary px-3 py-1 font-label text-label-sm hover:bg-light-primary hover:text-light-on-primary"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </article>
              );
            })}
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-headline text-headline-md">Customer Support Tickets</h2>
            {tickets.length === 0 ? (
              <div className="rounded-xl bg-light-surface border border-light-outline-variant p-6 text-body-md text-light-on-surface-variant">
                No support tickets submitted yet. Visitors can submit tickets from Contact &amp; Support Center.
              </div>
            ) : (
              tickets.map((t) => (
                <article key={t.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-3">
                  <div className="flex justify-between">
                    <span className="font-mono text-mono-sm text-light-primary">{t.id} · {t.name}</span>
                    <span className="rounded-full bg-light-primary-container px-2.5 py-0.5 font-label text-label-sm">{t.status}</span>
                  </div>
                  <p className="font-body text-body-md">{t.message}</p>
                  {t.replies.map((r, idx) => (
                    <div key={idx} className="rounded bg-light-surface-container-low p-2 font-body text-body-md">
                      <strong>{r.sender}:</strong> {r.message}
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ticketReplies[t.id] ?? ''}
                      onChange={(e) => setTicketReplies({ ...ticketReplies, [t.id]: e.target.value })}
                      placeholder="Reply to customer..."
                      className="flex-1 rounded-md border border-light-outline-variant px-3 py-1.5 font-body text-body-md"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!ticketReplies[t.id]?.trim()) return;
                        replySupportTicket(t.id, ticketReplies[t.id].trim());
                        setTicketReplies({ ...ticketReplies, [t.id]: '' });
                      }}
                      className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
                    >
                      Send Reply
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  );
};
