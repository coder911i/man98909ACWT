import React, { useState } from 'react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';

export const FaqPage: React.FC = () => {
  const { faqItems, navigate, settings } = useStore();
  const [activeTab, setActiveTab] = useState<'faq' | 'shipping' | 'returns' | 'privacy'>('faq');
  const [openIdx, setOpenIdx] = useState<number>(0);
  const [search, setSearch] = useState('');

  const visibleFaqs = faqItems.filter((item) => item.visible);
  const filteredFaqs = visibleFaqs.filter(
    (item) =>
      item.question.toLowerCase().includes(search.toLowerCase()) ||
      item.answer.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase())
  );

  const tabs: { id: 'faq' | 'shipping' | 'returns' | 'privacy'; label: string }[] = [
    { id: 'faq', label: 'Product & Certification FAQ' },
    { id: 'shipping', label: 'Shipping Policy' },
    { id: 'returns', label: 'Returns & Refunds' },
    { id: 'privacy', label: 'Privacy & Legal' },
  ];

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-10">
        {/* Hero & Search */}
        <section className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 md:p-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-label text-label-sm text-light-primary uppercase">Customer Assurance</span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
              Frequently Asked Questions &amp; Policies
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-2">
              Clear, verifiable answers on ISO 9001 lab certificates, Shiprocket insured shipping, 7-day returns, and
              Vedic product care.
            </p>
          </div>
          <div className="w-full md:w-80">
            <label htmlFor="faq-search" className="sr-only">
              Search FAQs
            </label>
            <div className="relative">
              <span
                className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              >
                search
              </span>
              <input
                id="faq-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (activeTab !== 'faq') setActiveTab('faq');
                }}
                placeholder="Search questions or categories..."
                className="w-full rounded-full border border-light-outline-variant bg-light-surface pl-10 pr-4 py-2.5 font-body text-body-md text-light-on-surface"
              />
            </div>
          </div>
        </section>

        {/* Policy Tabs */}
        <section aria-label="FAQ and Policy Sections" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2 border-b border-light-outline-variant pb-4" role="tablist">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={
                    active
                      ? 'rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-lg whitespace-nowrap shrink-0'
                      : 'rounded-full border border-light-outline-variant bg-light-surface text-light-on-surface-variant px-5 py-2 font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap shrink-0'
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'faq' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 flex flex-col gap-3">
                {filteredFaqs.length === 0 ? (
                  <div className="rounded-xl border border-light-outline-variant bg-light-surface p-8 text-center">
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      No FAQ items matched “{search}”.
                    </p>
                  </div>
                ) : (
                  filteredFaqs.map((item, idx) => {
                    const isOpen = openIdx === idx;
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                          className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left font-title text-title-md text-light-on-surface hover:bg-light-surface-container-low"
                        >
                          <span>
                            <span className="font-label text-label-sm text-light-primary uppercase block mb-0.5">
                              {item.category}
                            </span>
                            {item.question}
                          </span>
                          <span
                            className={`material-symbols-outlined text-title-md text-light-primary shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          >
                            expand_more
                          </span>
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5 font-body text-body-md text-light-on-surface-variant border-t border-light-outline-variant pt-3">
                            {item.answer}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <aside className="lg:col-span-4 rounded-xl bg-light-primary-container p-6 flex flex-col justify-between gap-6 self-start">
                <div>
                  <span className="font-label text-label-sm text-light-on-primary-container uppercase">
                    Need Direct Help?
                  </span>
                  <h2 className="font-headline text-headline-md text-light-on-primary-container mt-1">
                    Speak with Our Studio
                  </h2>
                  <p className="font-body text-body-md text-light-on-primary-container mt-2">
                    Have a question about an order, bracelet sizing, or lab report? Reach our Muzaffarnagar studio directly.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('contact')}
                    className="inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary px-6 py-3 font-label text-label-lg hover:bg-light-secondary transition-colors"
                  >
                    Contact Support
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('legal', { legalDoc: 'business-gst' })}
                    className="inline-flex items-center justify-center rounded-full border border-light-primary text-light-primary px-6 py-2.5 font-label text-label-sm"
                  >
                    Business &amp; GST Info
                  </button>
                </div>
              </aside>
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="rounded-xl border border-light-outline-variant bg-light-surface p-6 md:p-8 flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Shipping &amp; Insured Delivery Policy
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Orders ship from {settings.dispatchAddress} ({settings.shippingSla}) via Shiprocket integrated couriers.
              </p>
              <button
                type="button"
                onClick={() => navigate('legal', { legalDoc: 'shipping' })}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm self-start"
              >
                Read Full Shipping Policy
              </button>
            </div>
          )}

          {activeTab === 'returns' && (
            <div className="rounded-xl border border-light-outline-variant bg-light-surface p-6 md:p-8 flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                7-Day Return &amp; Replacement Policy
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Unworn items with intact tamper-evident seals and original lab certificates (where issued) may be returned
                within 7 days of delivery. Approved refunds are credited within 3–5 business days.
              </p>
              <button
                type="button"
                onClick={() => navigate('legal', { legalDoc: 'refund' })}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm self-start"
              >
                Read Full Cancellation &amp; Refund Policy
              </button>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="rounded-xl border border-light-outline-variant bg-light-surface p-6 md:p-8 flex flex-col gap-4">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Privacy Policy &amp; Terms of Service
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Customer contact and birth details are protected under our Privacy Policy. Legal inquiries: {settings.supportEmail}.
              </p>
              <button
                type="button"
                onClick={() => navigate('legal', { legalDoc: 'privacy' })}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm self-start"
              >
                Open Legal Center
              </button>
            </div>
          )}
        </section>
      </main>
    </StorefrontLayout>
  );
};
