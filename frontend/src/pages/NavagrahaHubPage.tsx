import React, { useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { NAVAGRAHA_DATA } from '../data/seedData';

export const NavagrahaHubPage: React.FC = () => {
  const { navigate } = useStore();
  const [selectedKey, setSelectedKey] = useState<string>('surya');

  const active = NAVAGRAHA_DATA.find((g) => g.key === selectedKey) ?? NAVAGRAHA_DATA[0];

  return (
    <StorefrontLayout>
      {/* Cosmic Black & Gold Interactive Navagraha Stage */}
      <section className="bg-dark-surface text-dark-on-surface py-12 border-b border-dark-outline-variant">
        <div className="max-w-[1280px] mx-auto px-gutter-md md:px-gutter-xl flex flex-col gap-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="font-label text-label-sm text-solar-gold uppercase">
                Lahiri Ayanamsa · Jyotish Shastra
              </span>
              <h1 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface mt-1">
                The Nine Navagraha
              </h1>
              <p className="font-body text-body-md text-dark-on-surface-variant mt-2 max-w-2xl">
                Explore each celestial graha, its Beej mantra, ruling day, and recommended authentic Vedic Ratna or
                Rudraksha.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('solar-system')}
              className="self-start rounded-full border border-solar-gold text-solar-gold px-5 py-2.5 font-label text-label-lg hover:bg-dark-primary-container transition-colors whitespace-nowrap shrink-0"
            >
              Launch 3D Solar System
            </button>
          </div>

          {/* 9 Graha Selector Tabs */}
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5" role="tablist" aria-label="Select a Navagraha">
            {NAVAGRAHA_DATA.map((graha) => {
              const isSelected = graha.key === selectedKey;
              return (
                <button
                  key={graha.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedKey(graha.key)}
                  className={
                    isSelected
                      ? 'rounded-lg border border-solar-gold bg-dark-primary-container px-3 py-3 text-center flex flex-col items-center gap-1 transition-colors'
                      : 'rounded-lg border border-dark-outline-variant bg-dark-surface-container-low px-3 py-3 text-center flex flex-col items-center gap-1 hover:border-solar-gold transition-colors'
                  }
                >
                  <span className={`w-3.5 h-3.5 rounded-full ${graha.dotColorClass}`} />
                  <span
                    className={`font-label text-label-sm ${isSelected ? 'text-solar-gold' : 'text-dark-on-surface'}`}
                  >
                    {graha.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Graha Detail Card */}
          <div className="rounded-xl bg-dark-surface-container-low border border-dark-outline-variant p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-dark-primary-container text-solar-gold px-3 py-1 font-label text-label-sm">
                  {active.tag}
                </span>
                <span className="font-mono text-mono-md text-dark-on-surface-variant">{active.metal}</span>
              </div>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface">
                {active.title}
              </h2>
              <p className="font-body text-body-lg text-dark-on-surface-variant">{active.desc}</p>
              <div className="rounded-lg bg-dark-surface-container p-4 border border-dark-outline-variant">
                <span className="font-label text-label-sm text-solar-gold uppercase">Vedic Beej Mantra</span>
                <p className="font-mono text-mono-md text-dark-on-surface mt-1">{active.mantra}</p>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-light-surface text-light-on-surface p-5 flex items-center gap-4">
              <SmartImage
                imageKey={active.imageKey}
                alt={active.prodName}
                className="w-24 h-24 rounded-lg object-cover shrink-0"
              />
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className="font-label text-label-sm text-light-primary uppercase">Aligned Product</span>
                <h3 className="font-title text-title-md text-light-on-surface">{active.prodName}</h3>
                <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                  {active.prodPrice}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('product', { productId: active.prodId })}
                  className="mt-1 inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline self-start"
                >
                  View Product
                  <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* White & Aqua Complementary Remedies Grid */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-12 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Curated By Graha</span>
            <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">
              Essential Planetary Artifacts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('shop')}
            className="font-label text-label-lg text-light-primary hover:underline self-start sm:self-auto"
          >
            Browse Full Catalog
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <article className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col">
            <SmartImage
              imageKey="yellowSapphire"
              alt="Ceylon Yellow Sapphire for Guru"
              className="w-full h-52 object-cover"
            />
            <div className="p-5 flex flex-col gap-2 flex-1">
              <span className="font-label text-label-sm text-light-primary">Guru (Jupiter)</span>
              <h3 className="font-title text-title-lg text-light-on-surface">Ceylon Yellow Sapphire</h3>
              <p className="font-body text-body-md text-light-on-surface-variant flex-1">
                Enhances wisdom, dharma, and auspicious fortune.
              </p>
              <button
                type="button"
                onClick={() => navigate('product', { productId: 'prod-pukhraj' })}
                className="mt-2 font-label text-label-lg text-light-primary hover:underline self-start"
              >
                Explore Pukhraj
              </button>
            </div>
          </article>

          <article className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col">
            <SmartImage
              imageKey="blueSapphire"
              alt="Natural Blue Sapphire for Shani"
              className="w-full h-52 object-cover"
            />
            <div className="p-5 flex flex-col gap-2 flex-1">
              <span className="font-label text-label-sm text-light-primary">Shani (Saturn)</span>
              <h3 className="font-title text-title-lg text-light-on-surface">Natural Blue Sapphire</h3>
              <p className="font-body text-body-md text-light-on-surface-variant flex-1">
                Supports discipline, clarity, and karmic balance.
              </p>
              <button
                type="button"
                onClick={() => navigate('product', { productId: 'prod-neelam' })}
                className="mt-2 font-label text-label-lg text-light-primary hover:underline self-start"
              >
                Explore Neelam
              </button>
            </div>
          </article>

          <article className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col">
            <SmartImage
              imageKey="shriYantra"
              alt="Copper Shri Yantra for Shukra"
              className="w-full h-52 object-cover"
            />
            <div className="p-5 flex flex-col gap-2 flex-1">
              <span className="font-label text-label-sm text-light-primary">Shukra (Venus)</span>
              <h3 className="font-title text-title-lg text-light-on-surface">Panchdhatu Shri Yantra</h3>
              <p className="font-body text-body-md text-light-on-surface-variant flex-1">
                Sacred geometry for harmony and abundance.
              </p>
              <button
                type="button"
                onClick={() => navigate('product', { productId: 'prod-yantra' })}
                className="mt-2 font-label text-label-lg text-light-primary hover:underline self-start"
              >
                Explore Yantra
              </button>
            </div>
          </article>
        </div>
      </main>
    </StorefrontLayout>
  );
};
