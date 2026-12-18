import React from 'react';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { LegalDocKey } from '../types/store';

export const LegalPage: React.FC = () => {
  const { selectedLegalDoc, setSelectedLegalDoc, settings, shippingRules, navigate } = useStore();

  const docs: { key: LegalDocKey; label: string }[] = [
    { key: 'privacy', label: 'Privacy Policy (DPDP Act)' },
    { key: 'terms', label: 'Terms & Conditions' },
    { key: 'shipping', label: 'Shipping Policy' },
    { key: 'refund', label: 'Cancellation & Refund' },
    { key: 'business-gst', label: 'Business & GST Details' },
  ];

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-8">
        <div>
          <span className="font-label text-label-sm text-light-primary uppercase">Trust &amp; Statutory Disclosures</span>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
            Legal &amp; Business Policies
          </h1>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-4" role="tablist">
          {docs.map((d) => {
            const active = selectedLegalDoc === d.key;
            return (
              <button
                key={d.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedLegalDoc(d.key)}
                className={`rounded-full px-4 py-2 font-label text-label-sm whitespace-nowrap ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'border border-light-outline-variant bg-light-surface text-light-on-surface-variant hover:bg-light-primary-container'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        <section className="rounded-xl border border-light-outline-variant bg-light-surface p-6 md:p-8 flex flex-col gap-4 font-body text-body-md text-light-on-surface-variant">
          {selectedLegalDoc === 'privacy' && (
            <>
              <h2 className="font-headline text-headline-md text-light-on-surface">Privacy Policy (India DPDP Act Aligned)</h2>
              <p>
                {settings.businessLegalName} collects customer contact details, delivery addresses, and optional consultation
                birth data strictly for fulfilling orders, generating GST invoices, and delivering requested Vaidik
                advisory sessions.
              </p>
              <ul className="list-disc pl-5 flex flex-col gap-2">
                <li>Gateway-hosted payments ensure no card numbers or UPI PINs are stored on our servers.</li>
                <li>Explicit consent is captured for consultation birth records and newsletter subscriptions (with one-click unsubscribe).</li>
                <li>Customers may request correction or deletion of stored personal records via {settings.supportEmail}.</li>
              </ul>
            </>
          )}

          {selectedLegalDoc === 'terms' && (
            <>
              <h2 className="font-headline text-headline-md text-light-on-surface">Terms &amp; Conditions</h2>
              <p>
                All merchandise on Astro Logical™ Solutions (ASTROVIDYA) is listed with transparent MRP, selling price,
                taxes, and verified specifications in compliance with applicable Indian Legal Metrology guidelines.
              </p>
              <ul className="list-disc pl-5 flex flex-col gap-2">
                <li>Rudraksha, Gemstone, Crystal, and Yantra items represent traditional spiritual artifacts and make no medical or financial guarantees.</li>
                <li>Vaidik consultations reflect classical Jyotish, Ank Jyotish, and Vastu principles.</li>
                <li>Orders placed before stock depletion are confirmed upon verified payment or COD PIN confirmation.</li>
              </ul>
            </>
          )}

          {selectedLegalDoc === 'shipping' && (
            <>
              <h2 className="font-headline text-headline-md text-light-on-surface">Shipping Policy (Shiprocket &amp; Insured Dispatch)</h2>
              <p>
                Orders ship from {settings.dispatchAddress} ({settings.shippingSla}).
              </p>
              <ul className="list-disc pl-5 flex flex-col gap-2">
                <li>Complimentary insured shipping applies on orders of {formatINR(shippingRules.freeShippingThreshold)} and above.</li>
                <li>Standard rates: North India {formatINR(shippingRules.northZoneRate)} · Rest of India {formatINR(shippingRules.restOfIndiaRate)} · Remote zones {formatINR(shippingRules.remoteZoneRate)}.</li>
                <li>Cash on Delivery carries a fee of {formatINR(shippingRules.codCharge)} on eligible PIN codes up to {formatINR(shippingRules.codMaxOrderValue)}.</li>
              </ul>
            </>
          )}

          {selectedLegalDoc === 'refund' && (
            <>
              <h2 className="font-headline text-headline-md text-light-on-surface">Cancellation, Return &amp; Refund Policy</h2>
              <ul className="list-disc pl-5 flex flex-col gap-2">
                <li>Orders cancelled prior to Shiprocket handover automatically restore SKU inventory and trigger a full refund to the original payment method.</li>
                <li>Eligible unmounted items in original tamper-evident packaging with accompanying certificate (where issued) may be requested for return or replacement within 7 days of delivery.</li>
                <li>Approved refunds reflect in 3–5 business days; custom-sized bracelets or Product-on-Demand orders follow custom exchange guidelines.</li>
              </ul>
            </>
          )}

          {selectedLegalDoc === 'business-gst' && (
            <>
              <h2 className="font-headline text-headline-md text-light-on-surface">Contact, Business &amp; GST Disclosure</h2>
              <div className="rounded-lg bg-light-surface-container-low border border-light-outline-variant p-5 flex flex-col gap-2">
                <p><strong>Registered Legal Name:</strong> {settings.businessLegalName}</p>
                <p><strong>GSTIN:</strong> <span className="font-mono">{settings.gstin}</span> (Default Tax Rate: {settings.defaultGstPercent}%)</p>
                <p><strong>Dispatch &amp; Grievance Office:</strong> {settings.dispatchAddress}</p>
                <p><strong>Support Email:</strong> {settings.supportEmail} · <strong>Phone:</strong> {settings.supportPhone}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('contact')}
                className="rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-sm self-start"
              >
                Open Contact &amp; Support Center
              </button>
            </>
          )}
        </section>
      </main>
    </StorefrontLayout>
  );
};
