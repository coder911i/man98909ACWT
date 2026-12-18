import React, { useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { ReturnReplacementRequest } from '../types/store';

export const OrdersPage: React.FC = () => {
  const {
    orders,
    refunds,
    settings,
    cancelOrder,
    requestReturnOrReplacement,
    navigate,
  } = useStore();

  const [viewMode, setViewMode] = useState<'list' | 'request' | 'empty'>(orders.length === 0 ? 'empty' : 'list');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? '');
  const [invoiceOrderId, setInvoiceOrderId] = useState<string | null>(null);

  const [reqType, setReqType] = useState<ReturnReplacementRequest['type']>('Return');
  const [reqReason, setReqReason] = useState('Bead / size mismatch or seal damaged in transit');
  const [reqPhotoNote, setReqPhotoNote] = useState('');
  const [actionDoneMsg, setActionDoneMsg] = useState<string | null>(null);

  const activeOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0];
  const invoiceOrder = orders.find((o) => o.id === invoiceOrderId) ?? null;

  const activeTabClass =
    'rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm whitespace-nowrap shrink-0 transition-colors';
  const idleTabClass =
    'rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap shrink-0 transition-colors';

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    if (reqType === 'Cancellation') {
      cancelOrder(activeOrder.id, reqReason);
      setActionDoneMsg(`Order ${activeOrder.id} cancelled; SKU stock restored and refund initiated.`);
    } else {
      requestReturnOrReplacement(activeOrder.id, {
        type: reqType,
        reason: reqReason,
        photoNote: reqPhotoNote.trim() || undefined,
      });
      setActionDoneMsg(`${reqType} request logged for ${activeOrder.id} under 7-day policy window.`);
    }
  };

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-light-outline-variant pb-5">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Fulfilment &amp; Tracking</span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
              My Orders, Invoices &amp; Returns
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setViewMode(orders.length === 0 ? 'empty' : 'list');
                setActionDoneMsg(null);
              }}
              className={viewMode === 'list' ? activeTabClass : idleTabClass}
            >
              Orders &amp; 7-Stage Tracking ({orders.length})
            </button>
            {orders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setViewMode('request');
                  setActionDoneMsg(null);
                }}
                className={viewMode === 'request' ? activeTabClass : idleTabClass}
              >
                Return / Replacement / Cancel
              </button>
            )}
          </div>
        </div>

        {/* View 1: Orders with 7-Stage Lifecycle Timeline & GST Invoice */}
        {viewMode === 'list' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 flex flex-col gap-5">
              {orders.map((order) => (
                <article
                  key={order.id}
                  className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                    <div>
                      <span className="font-mono text-mono-md text-light-primary tabular-nums font-semibold">
                        Order {order.id} · {order.placedDate}
                      </span>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant">
                        Courier: {order.courierName} · AWB: {order.awb} · PIN {order.pincode}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-light-surface-container-low border border-light-outline-variant px-3 py-1 font-mono text-mono-sm">
                        {order.paymentMethod} · {order.paymentStatus}
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 font-label text-label-sm ${
                          order.status === 'Cancelled'
                            ? 'bg-error/10 text-error'
                            : 'bg-light-primary-container text-light-on-primary-container'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </div>

                  {/* Line Items preserving exact SKU, variant, qty, price */}
                  <div className="flex flex-col gap-2.5">
                    {order.items.map((line) => (
                      <div key={line.sku} className="flex items-center gap-4">
                        <SmartImage
                          imageKey={line.imageKey}
                          alt={line.name}
                          className="w-16 h-16 rounded-md object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <h2 className="font-title text-title-md text-light-on-surface">
                            {line.name} — {line.variantLabel}
                          </h2>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant">
                            SKU: {line.sku} · Qty: {line.quantity} × {formatINR(line.unitPrice)}
                            {line.customNotes ? ` · ${line.customNotes}` : ''}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-light-on-surface font-medium shrink-0">
                          {formatINR(line.unitPrice * line.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.fulfillmentNotes && (
                    <p className="rounded-md bg-light-surface-container-low px-3 py-2 font-mono text-mono-sm text-light-on-surface-variant">
                      Fulfilment Notes: {order.fulfillmentNotes}
                    </p>
                  )}

                  {/* 7-Stage Shiprocket Timeline */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 pt-2 border-t border-light-outline-variant">
                    {order.timeline.map((step) => (
                      <div
                        key={step.stage}
                        className={`rounded-lg px-2.5 py-2 border text-center ${
                          step.done
                            ? 'border-light-primary bg-light-primary-container/60 text-light-on-surface'
                            : 'border-light-outline-variant bg-light-surface-container-low text-light-on-surface-variant opacity-60'
                        }`}
                      >
                        <div className="font-label text-label-sm leading-tight">{step.stage}</div>
                        <div className="font-mono text-mono-sm text-light-primary mt-0.5 truncate">{step.time}</div>
                      </div>
                    ))}
                  </div>

                  {order.returnRequest && (
                    <div className="rounded-lg border border-light-primary/30 bg-light-primary-container/40 p-3 font-body text-body-md">
                      <strong>{order.returnRequest.type}:</strong> {order.returnRequest.reason} — Status:{' '}
                      <span className="font-mono text-light-primary">{order.returnRequest.adminStatus}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setInvoiceOrderId(order.id)}
                        className="rounded-full border border-light-primary text-light-primary px-4 py-2 font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap"
                      >
                        GST Tax Invoice (PDF)
                      </button>
                      {order.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setReqType(order.status === 'Delivered' ? 'Return' : 'Cancellation');
                            setViewMode('request');
                          }}
                          className="rounded-full border border-error/40 text-error px-4 py-2 font-label text-label-sm hover:bg-error/10 whitespace-nowrap"
                        >
                          {order.status === 'Delivered' ? 'Return / Replace (7 Days)' : 'Cancel Order'}
                        </button>
                      )}
                    </div>
                    <div className="font-title text-title-md tabular-nums">
                      Total: {formatINR(order.amount)}
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <aside className="lg:col-span-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 flex flex-col gap-3 self-start">
              <h2 className="font-headline text-headline-md text-light-on-surface">Refund Status &amp; Timeline</h2>
              {refunds.length === 0 ? (
                <p className="font-body text-body-md text-light-on-surface-variant">No refunds initiated.</p>
              ) : (
                refunds.map((refund) => (
                  <div
                    key={refund.id}
                    className="rounded-lg bg-light-surface border border-light-outline-variant p-4 flex flex-col gap-1"
                  >
                    <div className="flex justify-between font-mono text-mono-sm text-light-primary">
                      <span>{refund.id} ({refund.type})</span>
                      <span>{formatINR(refund.amount)}</span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface">{refund.item}</p>
                    <span className="font-label text-label-sm text-success">{refund.status}</span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      Timeline: {refund.expectedTimeline}
                    </span>
                  </div>
                ))
              )}
            </aside>
          </section>
        )}

        {/* View 2: Return / Replacement / Cancellation Form */}
        {viewMode === 'request' && activeOrder && (
          <section className="max-w-xl mx-auto w-full rounded-xl bg-light-surface border border-light-outline-variant p-6 md:p-8 flex flex-col gap-5">
            {actionDoneMsg ? (
              <div className="text-center flex flex-col items-center gap-4">
                <span className="w-12 h-12 rounded-full bg-success/15 text-success flex items-center justify-center">
                  <span className="material-symbols-outlined">check_circle</span>
                </span>
                <h2 className="font-headline text-headline-md text-light-on-surface">Request Recorded</h2>
                <p className="font-body text-body-md text-light-on-surface-variant">{actionDoneMsg}</p>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
                >
                  Back to My Orders
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitRequest} className="flex flex-col gap-4">
                <div>
                  <span className="font-label text-label-sm text-light-primary uppercase">7-Day Policy Window</span>
                  <h2 className="font-headline text-headline-md text-light-on-surface mt-0.5">
                    Return, Replacement or Cancellation — {activeOrder.id}
                  </h2>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Select Order</span>
                  <select
                    value={selectedOrderId}
                    onChange={(e) => setSelectedOrderId(e.target.value)}
                    className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
                  >
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} — {o.productName} ({o.status})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-wrap gap-2">
                  {(['Return', 'Replacement', 'Cancellation'] as ReturnReplacementRequest['type'][]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setReqType(t)}
                      className={`rounded-full px-4 py-1.5 font-label text-label-sm border ${
                        reqType === t
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'border-light-outline-variant text-light-on-surface-variant'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm">Reason *</span>
                  <textarea
                    rows={3}
                    required
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                </label>

                {reqType !== 'Cancellation' && (
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm">Unboxing Photo Note / Reference (Optional)</span>
                    <input
                      type="text"
                      value={reqPhotoNote}
                      onChange={(e) => setReqPhotoNote(e.target.value)}
                      placeholder="e.g. seal-intact-photo.jpg"
                      className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                    />
                  </label>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className="rounded-full bg-error text-light-on-primary px-6 py-2.5 font-label text-label-lg"
                  >
                    Submit {reqType}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className="rounded-full border border-light-outline-variant px-6 py-2.5 font-label text-label-lg"
                  >
                    Back
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* View 3: Empty */}
        {viewMode === 'empty' && (
          <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-12 flex flex-col items-center text-center gap-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">No Orders Placed Yet</h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Once you order certified Rudraksh, gemstone, or Vastu pieces, Shiprocket live tracking and GST invoices appear here.
            </p>
            <button
              type="button"
              onClick={() => navigate('shop')}
              className="rounded-full bg-light-primary text-light-on-primary px-6 py-3 font-label text-label-lg"
            >
              Start Shopping
            </button>
          </section>
        )}

        {/* Printable GST Tax Invoice Modal */}
        {invoiceOrder && (
          <div className="fixed inset-0 z-50 bg-space-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <div className="w-full max-w-2xl rounded-xl bg-light-surface border border-light-outline-variant p-6 md:p-8 flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between border-b border-light-outline-variant pb-4">
                <div>
                  <span className="font-label text-label-sm text-light-primary uppercase">Tax Invoice &amp; Lab Record</span>
                  <h2 className="font-headline text-headline-md text-light-on-surface mt-1">{settings.businessLegalName}</h2>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant">
                    GSTIN: {settings.gstin} · {settings.dispatchAddress}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInvoiceOrderId(null)}
                  aria-label="Close Receipt"
                  className="w-9 h-9 rounded-full border border-light-outline-variant flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-title-md">close</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-body-md">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">Order &amp; Date</span>
                  <p className="font-mono text-mono-md">{invoiceOrder.id} · {invoiceOrder.placedDate}</p>
                  <p className="font-mono text-mono-sm text-light-primary">AWB: {invoiceOrder.awb}</p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">Billed &amp; Shipped To</span>
                  <p className="font-title text-title-md">{invoiceOrder.customerName}</p>
                  <p className="text-light-on-surface-variant">{invoiceOrder.shippingAddressText}</p>
                </div>
              </div>
              <table className="w-full text-left border-collapse border-y border-light-outline-variant text-body-md">
                <thead>
                  <tr className="border-b border-light-outline-variant font-label text-label-sm text-light-on-surface-variant">
                    <th className="py-2">Product / SKU</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceOrder.items.map((l) => (
                    <tr key={l.sku} className="border-b border-light-outline-variant/50">
                      <td className="py-2.5">
                        <div className="font-title text-title-md">{l.name} ({l.variantLabel})</div>
                        <div className="font-mono text-mono-sm text-light-on-surface-variant">
                          SKU: {l.sku} {l.customNotes ? `· ${l.customNotes}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{l.quantity}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(l.unitPrice)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(l.unitPrice * l.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="rounded-lg bg-light-surface-container-low p-4 flex flex-col gap-1.5 text-body-md">
                {invoiceOrder.cgstAmount > 0 ? (
                  <div className="flex justify-between">
                    <span>CGST (1.5%) + SGST (1.5%)</span>
                    <span className="font-mono tabular-nums">
                      {formatINR(invoiceOrder.cgstAmount)} + {formatINR(invoiceOrder.sgstAmount)}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between">
                    <span>IGST ({settings.defaultGstPercent}%)</span>
                    <span className="font-mono tabular-nums">{formatINR(invoiceOrder.igstAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Document / Cert</span>
                  <span className="font-mono text-success">{invoiceOrder.labCert}</span>
                </div>
                <div className="flex justify-between font-title text-title-md border-t border-light-outline-variant pt-2 mt-1">
                  <span>Total (GST Included)</span>
                  <span className="font-mono tabular-nums">{formatINR(invoiceOrder.amount)}</span>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-full border border-light-primary text-light-primary px-5 py-2.5 font-label text-label-lg"
                >
                  Print / Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceOrderId(null)}
                  className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </StorefrontLayout>
  );
};
