import React, { useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { Order, OrderStatus, ReturnReplacementRequest, ShippingRule } from '../types/store';

const PIPELINE_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Order Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Return Requested',
  'Cancelled',
];

export const AdminOrdersPage: React.FC = () => {
  const {
    orders,
    paymentLog,
    shippingRules,
    settings,
    updateOrderStatus,
    bulkUpdateOrderStatus,
    processRefund,
    resolveReturnRequest,
    updateShippingRules,
  } = useStore();

  const [tab, setTab] = useState<'orders' | 'payments' | 'shipping'>('orders');
  const [filter, setFilter] = useState<string>('All');
  const [selectedId, setSelectedId] = useState<string>(orders[0]?.id ?? '');
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('Packed');

  const [awbDraft, setAwbDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [refundAmountDraft, setRefundAmountDraft] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [printLabelOrder, setPrintLabelOrder] = useState<Order | null>(null);

  const [rulesDraft, setRulesDraft] = useState<ShippingRule>(shippingRules);
  const [rulesSaved, setRulesSaved] = useState(false);

  const filtered = orders.filter((o) => (filter === 'All' ? true : o.status === filter));
  const inspected = orders.find((o) => o.id === selectedId) ?? orders[0];

  const handleSelectOrder = (order: Order) => {
    setSelectedId(order.id);
    setAwbDraft(order.awb);
    setNotesDraft(order.fulfillmentNotes || '');
    setRefundAmountDraft(String(order.amount));
    setStatusNotice(null);
  };

  const toggleBulkId = (id: string) => {
    setSelectedBulkIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <AdminLayout
      title="Orders, Fulfillment, Payments & Shipping"
      subtitle="7-stage Shiprocket lifecycle, bulk status actions, GST labels, refunds & shipping rules"
      headerActions={
        <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-4 py-1.5 font-mono text-mono-sm tabular-nums whitespace-nowrap">
          {orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status)).length} Active Orders
        </span>
      }
    >
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3">
        {[
          { id: 'orders' as const, label: `Order Management (${orders.length})` },
          { id: 'payments' as const, label: `Payment Log & Refunds (${paymentLog.length})` },
          { id: 'shipping' as const, label: 'Shiprocket Rates & COD Rules' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 font-label text-label-sm whitespace-nowrap ${
              tab === t.id
                ? 'bg-light-primary text-light-on-primary'
                : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Orders + Bulk + Inspector */}
      {tab === 'orders' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <section className="xl:col-span-8 rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
            <div className="px-5 py-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Order Placed', 'Order Confirmed', 'Processing', 'Packed', 'Shipped', 'Return Requested'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded-full px-3 py-1 font-label text-label-sm whitespace-nowrap ${
                      filter === f
                        ? 'bg-light-primary text-light-on-primary'
                        : 'border border-light-outline-variant text-light-on-surface-variant'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {selectedBulkIds.length > 0 && (
                <div className="flex items-center gap-2 rounded-full bg-light-primary-container px-3 py-1">
                  <span className="font-mono text-mono-sm text-light-on-primary-container">
                    {selectedBulkIds.length} selected:
                  </span>
                  <select
                    value={bulkStatus}
                    onChange={(e) => setBulkStatus(e.target.value as OrderStatus)}
                    className="rounded border border-light-outline-variant bg-light-surface px-2 py-0.5 font-label text-label-sm"
                  >
                    {PIPELINE_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      bulkUpdateOrderStatus(selectedBulkIds, bulkStatus);
                      setSelectedBulkIds([]);
                    }}
                    className="rounded-full bg-light-primary text-light-on-primary px-3 py-0.5 font-label text-label-sm"
                  >
                    Apply Bulk
                  </button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                    <th className="py-3 px-4">Sel</th>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Customer / PIN</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Action</th>
                  </tr>
                </thead>
                <tbody className="font-body text-body-md divide-y divide-light-outline-variant">
                  {filtered.map((order) => (
                    <tr
                      key={order.id}
                      className={inspected?.id === order.id ? 'bg-light-primary-container/30' : 'hover:bg-light-surface-container-low/50'}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedBulkIds.includes(order.id)}
                          onChange={() => toggleBulkId(order.id)}
                          aria-label={`Select ${order.id}`}
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-mono-sm">
                        <div>{order.id}</div>
                        <div className="text-light-on-surface-variant">{order.placedDate}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-title text-title-md">{order.customerName}</div>
                        <div className="font-mono text-mono-sm text-light-on-surface-variant">PIN {order.pincode} · {order.paymentMethod}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="rounded-full bg-light-surface-container-low border border-light-outline-variant px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap">
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-mono-sm tabular-nums">{formatINR(order.amount)}</td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleSelectOrder(order)}
                          className="font-label text-label-sm text-light-primary hover:underline"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Inspector */}
          {inspected && (
            <aside className="xl:col-span-4 rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
                <div>
                  <span className="font-label text-label-sm text-light-primary uppercase">Fulfillment Inspector</span>
                  <h2 className="font-headline text-headline-md">{inspected.id}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPrintLabelOrder(inspected)}
                  className="rounded-full border border-light-primary text-light-primary px-3 py-1 font-label text-label-sm"
                >
                  Print Label / GST
                </button>
              </div>

              <div className="rounded-lg bg-light-surface-container-low p-3.5 flex flex-col gap-1.5 text-body-md">
                <div className="font-title text-title-md">{inspected.customerName} ({inspected.customerPhone})</div>
                <div className="text-light-on-surface-variant">{inspected.shippingAddressText}</div>
                <div className="font-mono text-mono-sm text-light-primary pt-1">
                  {inspected.items.map((i) => `${i.sku} (${i.variantLabel} × ${i.quantity})`).join(', ')}
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Lifecycle Stage</span>
                <select
                  value={inspected.status}
                  onChange={(e) => {
                    updateOrderStatus(inspected.id, e.target.value as OrderStatus, awbDraft, notesDraft);
                    setStatusNotice(`Stage updated to ${e.target.value}.`);
                  }}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
                >
                  {PIPELINE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Shiprocket AWB Number</span>
                <input
                  type="text"
                  value={awbDraft}
                  onChange={(e) => setAwbDraft(e.target.value)}
                  placeholder="e.g. BD-774839201"
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Fulfillment / Custom Bracelet Size Notes</span>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Carry custom wrist inches or PoD notes into packing..."
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(inspected.id, inspected.status === 'Order Placed' ? 'Order Confirmed' : inspected.status, awbDraft, notesDraft);
                  setStatusNotice('AWB & fulfillment notes saved.');
                }}
                className="rounded-full bg-light-primary text-light-on-primary py-2.5 font-label text-label-lg"
              >
                Save Dispatch Details
              </button>

              {inspected.returnRequest && (
                <div className="rounded-lg border border-error/40 bg-error/5 p-3 flex flex-col gap-2">
                  <span className="font-label text-label-sm text-error">
                    Customer {inspected.returnRequest.type}: {inspected.returnRequest.adminStatus}
                  </span>
                  <p className="font-body text-body-md">{inspected.returnRequest.reason}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        'Approved · Reverse Pickup Scheduled',
                        'Approved · Refunded',
                        'Rejected',
                      ] as ReturnReplacementRequest['adminStatus'][]
                    ).map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        onClick={() => resolveReturnRequest(inspected.id, dec)}
                        className="rounded-full border border-light-outline-variant bg-light-surface px-2.5 py-1 font-label text-label-sm"
                      >
                        {dec}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
                <span className="font-label text-label-sm">Issue Full / Partial Refund</span>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={refundAmountDraft}
                    onChange={(e) => setRefundAmountDraft(e.target.value)}
                    placeholder="Amount INR"
                    className="flex-1 rounded-md border border-light-outline-variant px-3 py-1.5 font-mono text-mono-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Number(refundAmountDraft) || inspected.amount;
                      processRefund(inspected.id, amt, amt >= inspected.amount ? 'Full' : 'Partial');
                      setStatusNotice(`Refund of ${formatINR(amt)} recorded in Payment Log.`);
                    }}
                    className="rounded-full border border-error text-error px-3 py-1.5 font-label text-label-sm"
                  >
                    Process Refund
                  </button>
                </div>
              </div>

              {statusNotice && <p className="font-mono text-mono-sm text-success">{statusNotice}</p>}
            </aside>
          )}
        </div>
      )}

      {/* Tab 2: Payment Gateway Log */}
      {tab === 'payments' && (
        <section className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                  <th className="py-3 px-5">Gateway Ref</th>
                  <th className="py-3 px-5">Order ID</th>
                  <th className="py-3 px-5">Customer</th>
                  <th className="py-3 px-5">Method</th>
                  <th className="py-3 px-5">Amount</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="font-body text-body-md divide-y divide-light-outline-variant">
                {paymentLog.map((txn) => (
                  <tr key={txn.id}>
                    <td className="py-3 px-5 font-mono text-mono-sm text-light-primary">{txn.gatewayRef}</td>
                    <td className="py-3 px-5 font-mono text-mono-sm">{txn.orderId}</td>
                    <td className="py-3 px-5">{txn.customerName}</td>
                    <td className="py-3 px-5">{txn.method}</td>
                    <td className="py-3 px-5 font-mono tabular-nums">{formatINR(txn.amount)}</td>
                    <td className="py-3 px-5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                          txn.status === 'Failed'
                            ? 'bg-error/10 text-error'
                            : txn.status === 'Captured'
                            ? 'bg-success/15 text-success'
                            : 'bg-light-primary-container text-light-on-primary-container'
                        }`}
                      >
                        {txn.status}
                      </span>
                    </td>
                    <td className="py-3 px-5 font-mono text-mono-sm text-light-on-surface-variant">{txn.timestamp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: Shipping Rules & Fallback Rates */}
      {tab === 'shipping' && (
        <section className="max-w-2xl rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Shiprocket Fallback Rates &amp; COD Guardrails
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Free Insured Shipping Threshold (INR)</span>
              <input
                type="number"
                value={rulesDraft.freeShippingThreshold}
                onChange={(e) => setRulesDraft({ ...rulesDraft, freeShippingThreshold: Number(e.target.value) || 0 })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">North India Zone Rate (INR)</span>
              <input
                type="number"
                value={rulesDraft.northZoneRate}
                onChange={(e) => setRulesDraft({ ...rulesDraft, northZoneRate: Number(e.target.value) || 0 })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Rest of India Rate (INR)</span>
              <input
                type="number"
                value={rulesDraft.restOfIndiaRate}
                onChange={(e) => setRulesDraft({ ...rulesDraft, restOfIndiaRate: Number(e.target.value) || 0 })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Remote Zone Rate (INR)</span>
              <input
                type="number"
                value={rulesDraft.remoteZoneRate}
                onChange={(e) => setRulesDraft({ ...rulesDraft, remoteZoneRate: Number(e.target.value) || 0 })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Cash on Delivery Handling Charge (INR)</span>
              <input
                type="number"
                value={rulesDraft.codCharge}
                onChange={(e) => setRulesDraft({ ...rulesDraft, codCharge: Number(e.target.value) || 0 })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">COD Max Order Value Limit (INR)</span>
              <input
                type="number"
                value={rulesDraft.codMaxOrderValue}
                onChange={(e) => setRulesDraft({ ...rulesDraft, codMaxOrderValue: Number(e.target.value) || 0 })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
              />
            </label>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                updateShippingRules(rulesDraft);
                setRulesSaved(true);
                setTimeout(() => setRulesSaved(false), 3000);
              }}
              className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
            >
              Save Shipping Rules
            </button>
            {rulesSaved && <span className="font-mono text-mono-sm text-success">Shipping rules synced to Cart &amp; PDP.</span>}
          </div>
        </section>
      )}

      {/* Printable Shipping Label & GST Invoice Slip */}
      {printLabelOrder && (
        <div className="fixed inset-0 z-50 bg-space-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <div className="flex justify-between items-start border-b border-light-outline-variant pb-3">
              <div>
                <span className="font-label text-label-sm text-light-primary uppercase">Shiprocket Dispatch Label</span>
                <h2 className="font-headline text-headline-md">{printLabelOrder.id}</h2>
              </div>
              <button type="button" onClick={() => setPrintLabelOrder(null)} className="font-label text-label-sm">
                Close
              </button>
            </div>
            <div className="rounded-lg border border-dashed border-light-outline p-4 flex flex-col gap-2 font-body text-body-md">
              <p><strong>Ship From:</strong> {settings.businessLegalName} (GSTIN: {settings.gstin}) · {settings.dispatchAddress}</p>
              <p><strong>Deliver To:</strong> {printLabelOrder.customerName} ({printLabelOrder.customerPhone})</p>
              <p>{printLabelOrder.shippingAddressText}</p>
              <p className="font-mono text-mono-sm">AWB: {printLabelOrder.awb} · Courier: {printLabelOrder.courierName}</p>
              <p className="font-mono text-mono-sm">
                Contents: {printLabelOrder.items.map((i) => `${i.name} [${i.variantLabel}] × ${i.quantity}`).join('; ')}
              </p>
              {printLabelOrder.fulfillmentNotes && (
                <p className="font-mono text-mono-sm text-light-primary">Packer Note: {printLabelOrder.fulfillmentNotes}</p>
              )}
              <p className="font-mono text-mono-sm">
                Payment: {printLabelOrder.paymentMethod} ({printLabelOrder.paymentStatus}) · Total {formatINR(printLabelOrder.amount)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full bg-light-primary text-light-on-primary py-2.5 font-label text-label-lg"
            >
              Print Label / Slip
            </button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
