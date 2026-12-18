import React, { useState } from 'react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { ProductCategory } from '../types/store';

export const ProductOnDemandPage: React.FC = () => {
  const { categories, podRequests, profile, submitPodRequest, quotePodRequest, navigate } = useStore();
  const [customerName, setCustomerName] = useState(profile.fullName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [email, setEmail] = useState(profile.email || '');
  const [productTitle, setProductTitle] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Rudraksh');
  const [desiredMaterial, setDesiredMaterial] = useState('');
  const [sizeSpec, setSizeSpec] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [budgetRange, setBudgetRange] = useState('₹5,000 – ₹15,000');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productTitle.trim() || !customerName.trim() || !phone.trim()) return;
    const req = submitPodRequest({
      customerName: customerName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      productTitle: productTitle.trim(),
      category,
      desiredMaterial: desiredMaterial.trim() || 'Nepal Rudraksh / 925 Silver',
      sizeSpec: sizeSpec.trim() || 'Standard Custom Specification',
      quantity: Math.max(1, quantity),
      budgetRange,
      referenceImageUrl: referenceImageUrl.trim() || undefined,
      description: description.trim() || productTitle.trim(),
    });
    setSubmittedId(req.id);
    setProductTitle('');
    setDescription('');
  };

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-10">
        <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 md:p-10">
          <span className="font-label text-label-sm text-light-primary uppercase">Made-to-Order · PRD Section 12</span>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
            Product on Demand &amp; Custom Sourcing
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl mt-2">
            Request rare Mukhi combinations, bespoke Siddh Malas, custom wrist sizes, or silver-mounted Jyotish stones.
            Our studio evaluates sourcing availability and sends a transparent price and production timeline quote.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-xl border border-light-outline-variant bg-light-surface p-6 md:p-8 flex flex-col gap-4"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface">Submit Custom Specification</h2>

            {submittedId && (
              <div className="rounded-lg bg-success/10 border border-success/30 p-4 flex items-center justify-between gap-3">
                <p className="font-body text-body-md text-success">
                  Request <strong>{submittedId}</strong> submitted for studio review. Updates will arrive via email &amp; WhatsApp.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Your Name *</span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Mobile / WhatsApp *</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Item / Product Title *</span>
                <input
                  type="text"
                  required
                  value={productTitle}
                  onChange={(e) => setProductTitle(e.target.value)}
                  placeholder="e.g. 108-Bead 8mm Nepal 5 Mukhi Siddh Mala"
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Material / Origin</span>
                <input
                  type="text"
                  value={desiredMaterial}
                  onChange={(e) => setDesiredMaterial(e.target.value)}
                  placeholder="Nepal / Silver 925 / Citrine"
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Size / Length / mm</span>
                <input
                  type="text"
                  value={sizeSpec}
                  onChange={(e) => setSizeSpec(e.target.value)}
                  placeholder="8 mm beads / 7.5 in wrist"
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Quantity</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value) || 1)}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-md tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Estimated Budget</span>
                <input
                  type="text"
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Reference Image URL / Note (Optional)</span>
                <input
                  type="text"
                  value={referenceImageUrl}
                  onChange={(e) => setReferenceImageUrl(e.target.value)}
                  placeholder="Paste link or mounting preference"
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Production &amp; Ritual Notes</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include knotting style, capping metal, ring size, or certification preference..."
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>

            <button
              type="submit"
              className="rounded-full bg-light-primary text-light-on-primary px-6 py-3 font-label text-label-lg hover:bg-light-secondary self-start"
            >
              Submit Custom Quote Request
            </button>
          </form>

          {/* Active Custom Requests & Quote Approval */}
          <aside className="lg:col-span-5 flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">Recent Studio Quotes</h2>
            {podRequests.map((req) => (
              <article
                key={req.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface p-5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-light-primary">{req.id}</span>
                  <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-2.5 py-0.5 font-label text-label-sm">
                    {req.status}
                  </span>
                </div>
                <h3 className="font-title text-title-md text-light-on-surface">{req.productTitle}</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {req.desiredMaterial} · {req.sizeSpec} · Qty {req.quantity}
                </p>
                {req.quotedPrice && (
                  <p className="font-mono text-mono-md text-light-primary">
                    Studio Quote: {formatINR(req.quotedPrice)} ({req.estimatedTimeline})
                  </p>
                )}
                {req.adminNotes && (
                  <p className="font-body text-body-md text-light-on-surface-variant italic">“{req.adminNotes}”</p>
                )}
                {req.status === 'Quoted' && (
                  <button
                    type="button"
                    onClick={() => {
                      quotePodRequest(
                        req.id,
                        req.quotedPrice ?? 4500,
                        req.estimatedTimeline ?? '7–10 business days',
                        'Approved & In Production',
                        req.adminNotes
                      );
                      navigate('orders');
                    }}
                    className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm self-start mt-1"
                  >
                    Approve Quote &amp; Track Production
                  </button>
                )}
              </article>
            ))}
          </aside>
        </div>
      </main>
    </StorefrontLayout>
  );
};
