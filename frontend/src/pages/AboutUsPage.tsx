import React from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';

export const AboutUsPage: React.FC = () => {
  const { settings, navigate } = useStore();

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-xl bg-light-surface-container-low border border-light-outline-variant p-6 md:p-10">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <span className="font-label text-label-sm text-light-primary uppercase">Our Heritage &amp; Studio</span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              Astro Logical™ Solutions (ASTROVIDYA)
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Founded by Maniesh RK Sharma in Muzaffarnagar, Uttar Pradesh, Astro Logical™ Solutions pairs traditional
              Vaidik Vidhya scholarship with documented physical verification, transparent MRP/GST disclosures, and
              insured Pan-India fulfillment.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('shop')}
                className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg"
              >
                Explore Products
              </button>
              <button
                type="button"
                onClick={() => navigate('astrology', { consultationService: 'Astrology' })}
                className="rounded-full border border-light-primary text-light-primary px-6 py-2.5 font-label text-label-lg"
              >
                Book Consultation
              </button>
            </div>
          </div>
          <div className="lg:col-span-5">
            <SmartImage
              imageKey="heroNavagraha"
              alt="Astro Logical Studio Craftsmanship"
              className="w-full h-72 object-cover rounded-xl border border-light-outline-variant"
            />
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article className="rounded-xl border border-light-outline-variant bg-light-surface p-6 flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-primary uppercase">Evidence-Led Standards</span>
            <h2 className="font-title text-title-lg text-light-on-surface">Honest Provenance &amp; Certificates</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              We distinguish natural, untreated, treated, and handcrafted items transparently. Where ISO 9001 X-ray or
              gemological lab certificates exist, serial numbers are downloadable prior to checkout.
            </p>
          </article>
          <article className="rounded-xl border border-light-outline-variant bg-light-surface p-6 flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-primary uppercase">Registered Business</span>
            <h2 className="font-title text-title-lg text-light-on-surface">{settings.businessLegalName}</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              GSTIN: <span className="font-mono text-mono-sm text-light-on-surface">{settings.gstin}</span>
              <br />
              Studio Dispatch: {settings.dispatchAddress}
            </p>
          </article>
          <article className="rounded-xl border border-light-outline-variant bg-light-surface p-6 flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-primary uppercase">Vaidik Advisory</span>
            <h2 className="font-title text-title-lg text-light-on-surface">Astrology, Numerology &amp; Vastu</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              One-on-one consultations aligned with Lahiri Ayanamsa principles, strictly respectful of client privacy and
              free of exaggerated promises.
            </p>
          </article>
        </section>

        <section className="rounded-xl border border-light-outline-variant bg-light-surface p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Looking for a Custom Specification?</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Submit bespoke Rudraksha Mala bead counts, silver mountings, or bulk Pooja kits via Product on Demand.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => navigate('product-on-demand')}
              className="rounded-full bg-light-primary text-light-on-primary px-5 py-2.5 font-label text-label-lg"
            >
              Product on Demand
            </button>
            <button
              type="button"
              onClick={() => navigate('contact')}
              className="rounded-full border border-light-outline-variant px-5 py-2.5 font-label text-label-lg"
            >
              Contact Studio
            </button>
          </div>
        </section>
      </main>
    </StorefrontLayout>
  );
};
