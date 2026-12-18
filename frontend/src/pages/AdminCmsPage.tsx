import React, { useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import { useStore } from '../context/StoreContext';
import { JournalArticle, PromoCoupon, SeoConfigEntry } from '../types/store';

export const AdminCmsPage: React.FC = () => {
  const {
    coupons,
    toggleCoupon,
    addCoupon,
    heroConfig,
    updateHeroConfig,
    whyChooseUs,
    updateWhyChooseUs,
    whatsappConfig,
    updateWhatsAppConfig,
    faqItems,
    updateFaqItems,
    subscribers,
    articles,
    publishArticle,
    seoConfigs,
    updateSeoConfig,
    navigate,
  } = useStore();

  const [tab, setTab] = useState<'coupons' | 'banners_faq' | 'newsletter' | 'journal_seo'>('coupons');

  // Coupons form
  const [code, setCode] = useState('');
  const [couponType, setCouponType] = useState<PromoCoupon['type']>('percentage');
  const [discount, setDiscount] = useState('10');
  const [fixedAmt, setFixedAmt] = useState('250');
  const [minOrder, setMinOrder] = useState('999');
  const [expiresAt, setExpiresAt] = useState('2027-03-31');
  const [desc, setDesc] = useState('');

  // Hero / WhatsApp / Why Choose Us / FAQ local state
  const [heroDraft, setHeroDraft] = useState(heroConfig);
  const [waDraft, setWaDraft] = useState(whatsappConfig);
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');
  const [newFaqCat, setNewFaqCat] = useState('Certification');
  const [cmsSavedMsg, setCmsSavedMsg] = useState<string | null>(null);

  // Articles & SEO
  const [artTitle, setArtTitle] = useState('');
  const [artCategory, setArtCategory] = useState<JournalArticle['category']>('rudraksha');
  const [artExcerpt, setArtExcerpt] = useState('');
  const [seoEdit, setSeoEdit] = useState<SeoConfigEntry>(
    seoConfigs[0] ?? { route: 'home', metaTitle: '', metaDescription: '', canonicalSlug: 'home' }
  );

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    addCoupon({
      code: code.trim().toUpperCase(),
      description: desc.trim() || `${code.trim().toUpperCase()} discount`,
      type: couponType,
      discountPercent: couponType === 'percentage' || couponType === 'first_order' ? Number(discount) || 10 : 0,
      fixedAmount: couponType === 'fixed' ? Number(fixedAmt) || 250 : undefined,
      minOrderValue: Number(minOrder) || 0,
      usageLimit: 500,
      expiresAt,
      active: true,
    });
    setCode('');
    setDesc('');
  };

  const handleExportSubscribersCsv = () => {
    const rows = [
      ['Email', 'Topics', 'Consent', 'Subscribed At', 'Status'],
      ...subscribers.map((s) => [s.email, `"${s.topics.join(' | ')}"`, String(s.consentAccepted), s.subscribedAt, s.status]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astro-logical-newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout
      title="Coupons, Banners, Newsletter, Journal & SEO CMS"
      subtitle="Edit hero banners, WhatsApp support settings, Why Choose Us, FAQs, coupons & Schema/Meta tags live"
    >
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3">
        {[
          { id: 'coupons' as const, label: `Coupon Management (${coupons.length})` },
          { id: 'banners_faq' as const, label: 'Hero, Trust Points, WhatsApp & FAQs' },
          { id: 'newsletter' as const, label: `Newsletter Subscribers (${subscribers.length})` },
          { id: 'journal_seo' as const, label: `Vedic Journal (${articles.length}) & SEO Manager` },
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

      {/* Tab 1: Coupons */}
      {tab === 'coupons' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleAddCoupon} className="xl:col-span-5 rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-3">
            <h2 className="font-title text-title-lg">Create Promo Coupon</h2>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Code (e.g. SHIVA15)"
                required
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm uppercase"
              />
              <select
                value={couponType}
                onChange={(e) => setCouponType(e.target.value as PromoCoupon['type'])}
                className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
              >
                <option value="percentage">Percentage Off</option>
                <option value="fixed">Fixed INR Off</option>
                <option value="free_shipping">Free Shipping</option>
                <option value="first_order">First Order Offer</option>
              </select>
              {couponType === 'fixed' ? (
                <input
                  type="number"
                  value={fixedAmt}
                  onChange={(e) => setFixedAmt(e.target.value)}
                  placeholder="INR Off"
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              ) : (
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  placeholder="% Off"
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
                />
              )}
              <input
                type="number"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                placeholder="Min Order INR"
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Short description"
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </div>
            <button type="submit" className="rounded-full bg-light-primary text-light-on-primary py-2.5 font-label text-label-sm">
              Create Coupon
            </button>
          </form>

          <section className="xl:col-span-7 flex flex-col gap-3">
            {coupons.map((c) => (
              <div key={c.code} className="rounded-xl bg-light-surface border border-light-outline-variant p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-mono-md text-light-primary font-semibold">{c.code}</span>
                  <span className="ml-2 font-mono text-mono-sm text-light-on-surface-variant">[{c.type}]</span>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {c.description} · Min ₹{c.minOrderValue} · {c.redemptions}/{c.usageLimit} used · Exp {c.expiresAt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCoupon(c.code)}
                  className={`rounded-full px-3.5 py-1 font-label text-label-sm ${c.active ? 'bg-success/15 text-success' : 'border border-light-outline-variant'}`}
                >
                  {c.active ? 'Active' : 'Paused'}
                </button>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* Tab 2: Hero Banner, Why Choose Us, WhatsApp & FAQs */}
      {tab === 'banners_faq' && (
        <div className="flex flex-col gap-6">
          {cmsSavedMsg && <p className="font-mono text-mono-sm text-success">{cmsSavedMsg}</p>}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <h2 className="font-title text-title-lg">R01 Hero Banner &amp; 3D Control</h2>
                <label className="flex items-center gap-2 font-label text-label-sm">
                  <input type="checkbox" checked={heroDraft.show3D} onChange={(e) => setHeroDraft({ ...heroDraft, show3D: e.target.checked })} />
                  <span>Show Lazy 3D Layer</span>
                </label>
              </div>
              <input
                type="text"
                value={heroDraft.headline}
                onChange={(e) => setHeroDraft({ ...heroDraft, headline: e.target.value })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <textarea
                rows={2}
                value={heroDraft.description}
                onChange={(e) => setHeroDraft({ ...heroDraft, description: e.target.value })}
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={heroDraft.primaryCtaLabel}
                  onChange={(e) => setHeroDraft({ ...heroDraft, primaryCtaLabel: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
                <input
                  type="text"
                  value={heroDraft.secondaryCtaLabel}
                  onChange={(e) => setHeroDraft({ ...heroDraft, secondaryCtaLabel: e.target.value })}
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  updateHeroConfig(heroDraft);
                  setCmsSavedMsg('Hero banner settings saved to live homepage.');
                }}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm self-start"
              >
                Save Hero Banner
              </button>
            </section>

            <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <h2 className="font-title text-title-lg">R10 Floating WhatsApp Support</h2>
                <label className="flex items-center gap-2 font-label text-label-sm">
                  <input type="checkbox" checked={waDraft.enabled} onChange={(e) => setWaDraft({ ...waDraft, enabled: e.target.checked })} />
                  <span>Enabled Site-Wide</span>
                </label>
              </div>
              <input
                type="text"
                value={waDraft.phoneNumber}
                onChange={(e) => setWaDraft({ ...waDraft, phoneNumber: e.target.value })}
                placeholder="WhatsApp number (with country code)"
                className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
              />
              <input
                type="text"
                value={waDraft.supportHours}
                onChange={(e) => setWaDraft({ ...waDraft, supportHours: e.target.value })}
                placeholder="Support hours label"
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <input
                type="text"
                value={waDraft.defaultMessage}
                onChange={(e) => setWaDraft({ ...waDraft, defaultMessage: e.target.value })}
                placeholder="Pre-filled greeting message"
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <button
                type="button"
                onClick={() => {
                  updateWhatsAppConfig(waDraft);
                  setCmsSavedMsg('WhatsApp settings updated.');
                }}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm self-start"
              >
                Save WhatsApp Settings
              </button>
            </section>
          </div>

          {/* Why Choose Us Visibility & Wording */}
          <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-3">
            <h2 className="font-title text-title-lg">R09 Why Choose Us (Approved Verifiable Claims Only)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {whyChooseUs.map((pt) => (
                <div key={pt.id} className="rounded-lg border border-light-outline-variant bg-light-surface-container-low p-3 flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="font-title text-title-md">{pt.title}</span>
                    <button
                      type="button"
                      onClick={() => updateWhyChooseUs(whyChooseUs.map((x) => (x.id === pt.id ? { ...x, visible: !x.visible } : x)))}
                      className={`rounded-full px-2 py-0.5 font-label text-label-sm ${pt.visible ? 'bg-success/15 text-success' : 'bg-error/10 text-error'}`}
                    >
                      {pt.visible ? 'Visible' : 'Hidden'}
                    </button>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">{pt.description}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Admin-Managed FAQ Manager */}
          <section className="rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg">FAQ Categories &amp; Answers ({faqItems.length})</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input
                type="text"
                value={newFaqCat}
                onChange={(e) => setNewFaqCat(e.target.value)}
                placeholder="Category"
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <input
                type="text"
                value={newFaqQ}
                onChange={(e) => setNewFaqQ(e.target.value)}
                placeholder="FAQ Question"
                className="md:col-span-2 rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newFaqQ.trim() || !newFaqA.trim()) return;
                  updateFaqItems([
                    ...faqItems,
                    { id: `faq-${Date.now()}`, category: newFaqCat, question: newFaqQ.trim(), answer: newFaqA.trim(), visible: true },
                  ]);
                  setNewFaqQ('');
                  setNewFaqA('');
                }}
                className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm"
              >
                + Add FAQ
              </button>
            </div>
            <input
              type="text"
              value={newFaqA}
              onChange={(e) => setNewFaqA(e.target.value)}
              placeholder="FAQ Answer (use factual wording only)..."
              className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
            />
            <div className="flex flex-col gap-2">
              {faqItems.map((f) => (
                <div key={f.id} className="rounded-lg bg-light-surface-container-low p-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-mono-sm text-light-primary">[{f.category}]</span>{' '}
                    <span className="font-title text-title-md">{f.question}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateFaqItems(faqItems.map((x) => (x.id === f.id ? { ...x, visible: !x.visible } : x)))}
                    className={`rounded-full px-3 py-1 font-label text-label-sm ${f.visible ? 'bg-success/15 text-success' : 'bg-error/10 text-error'}`}
                  >
                    {f.visible ? 'Visible' : 'Hidden'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Tab 3: Newsletter Subscribers */}
      {tab === 'newsletter' && (
        <section className="rounded-xl bg-light-surface border border-light-outline-variant overflow-hidden">
          <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
            <h2 className="font-title text-title-lg">R11 Newsletter Opt-In Subscribers</h2>
            <button
              type="button"
              onClick={handleExportSubscribersCsv}
              className="rounded-full bg-light-primary text-light-on-primary px-4 py-1.5 font-label text-label-sm"
            >
              Export Subscribers CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                  <th className="py-3 px-5">Email</th>
                  <th className="py-3 px-5">Topics Selected</th>
                  <th className="py-3 px-5">Consent</th>
                  <th className="py-3 px-5">Subscribed Date</th>
                  <th className="py-3 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="font-body text-body-md divide-y divide-light-outline-variant">
                {subscribers.map((sub) => (
                  <tr key={sub.email}>
                    <td className="py-3 px-5 font-mono text-mono-sm">{sub.email}</td>
                    <td className="py-3 px-5">{sub.topics.join(', ')}</td>
                    <td className="py-3 px-5 text-success">{sub.consentAccepted ? 'Verified' : 'Pending'}</td>
                    <td className="py-3 px-5 font-mono text-mono-sm">{sub.subscribedAt}</td>
                    <td className="py-3 px-5">
                      <span className="rounded-full bg-light-primary-container px-2.5 py-0.5 font-label text-label-sm">
                        {sub.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 4: Vedic Journal & SEO Meta / Schema Manager */}
      {tab === 'journal_seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-title text-title-lg">Vedic Journal Articles</h2>
              <button type="button" onClick={() => navigate('journal')} className="font-label text-label-sm text-light-primary hover:underline">
                View Live Journal
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <input
                type="text"
                value={artTitle}
                onChange={(e) => setArtTitle(e.target.value)}
                placeholder="New Article Headline"
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <select
                value={artCategory}
                onChange={(e) => setArtCategory(e.target.value as JournalArticle['category'])}
                className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
              >
                <option value="rudraksha">Rudraksh</option>
                <option value="gemstones">Gemstones</option>
                <option value="rituals">Rituals</option>
              </select>
              <textarea
                rows={2}
                value={artExcerpt}
                onChange={(e) => setArtExcerpt(e.target.value)}
                placeholder="Research excerpt..."
                className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
              <button
                type="button"
                onClick={() => {
                  if (!artTitle.trim() || !artExcerpt.trim()) return;
                  publishArticle({ title: artTitle.trim(), category: artCategory, excerpt: artExcerpt.trim() });
                  setArtTitle('');
                  setArtExcerpt('');
                }}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm self-start"
              >
                Publish Article
              </button>
            </div>
            {articles.map((a) => (
              <div key={a.id} className="rounded-lg border border-light-outline-variant p-3 flex justify-between items-center">
                <span className="font-title text-title-md">{a.title}</span>
                <span className="font-mono text-mono-sm text-light-primary">{a.status}</span>
              </div>
            ))}
          </section>

          <section className="lg:col-span-6 rounded-xl bg-light-surface border border-light-outline-variant p-6 flex flex-col gap-4">
            <h2 className="font-title text-title-lg">SEO &amp; GEO Route Meta Manager</h2>
            <select
              value={seoEdit.route}
              onChange={(e) => {
                const found = seoConfigs.find((s) => s.route === e.target.value);
                if (found) setSeoEdit(found);
              }}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-sm"
            >
              {seoConfigs.map((s) => (
                <option key={s.route} value={s.route}>
                  Route: /{s.route}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={seoEdit.metaTitle}
              onChange={(e) => setSeoEdit({ ...seoEdit, metaTitle: e.target.value })}
              placeholder="Meta Title"
              className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
            />
            <textarea
              rows={2}
              value={seoEdit.metaDescription}
              onChange={(e) => setSeoEdit({ ...seoEdit, metaDescription: e.target.value })}
              placeholder="Meta Description"
              className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md"
            />
            <input
              type="text"
              value={seoEdit.canonicalSlug}
              onChange={(e) => setSeoEdit({ ...seoEdit, canonicalSlug: e.target.value })}
              placeholder="Canonical Slug"
              className="rounded-md border border-light-outline-variant px-3 py-2 font-mono text-mono-sm"
            />
            <button
              type="button"
              onClick={() => {
                updateSeoConfig(seoEdit);
                setCmsSavedMsg(`SEO metadata updated for /${seoEdit.route}.`);
              }}
              className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm self-start"
            >
              Save SEO Meta
            </button>
          </section>
        </div>
      )}
    </AdminLayout>
  );
};
