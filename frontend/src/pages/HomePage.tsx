import React, { useState } from 'react';
import { LazyThreeViewer } from '../components/LazyThreeViewer';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { FeaturedGroupName } from '../types/store';

export const HomePage: React.FC = () => {
  const {
    products,
    categories,
    reviews,
    heroConfig,
    whyChooseUs,
    consultationServices,
    subscribeNewsletter,
    navigate,
    addToCart,
  } = useStore();

  const [hero3DActive, setHero3DActive] = useState(false);
  const [featuredGroupTab, setFeaturedGroupTab] = useState<FeaturedGroupName>('Premium Rudraksh');
  const [spotlight3D, setSpotlight3D] = useState(false);

  // R11 Homepage Newsletter state
  const [email, setEmail] = useState('');
  const [topics, setTopics] = useState<string[]>(['New products', 'Offers', 'Astrology & numerology updates']);
  const [consent, setConsent] = useState(true);
  const [newsFeedback, setNewsFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const publishedProducts = products.filter((p) => p.publishStatus === 'published');
  const visibleCategories = categories.filter((c) => c.visible).sort((a, b) => a.order - b.order);

  const bestSellers = publishedProducts.filter((p) => p.isBestSeller).slice(0, 4);
  const newArrivals = publishedProducts.filter((p) => p.isNewArrival).slice(0, 4);

  const featuredGroups: FeaturedGroupName[] = [
    'Premium Rudraksh',
    'Special Gemstone Bracelets',
    'Exclusive Pooja Products',
    'AMMOGH™ Premium Collection',
  ];
  const groupProducts = publishedProducts.filter((p) => p.featuredGroup === featuredGroupTab);
  const spotlightProd = groupProducts[0] ?? publishedProducts[0];

  const approvedReviews = reviews.filter((r) => r.status === 'Approved');
  const avgRating =
    approvedReviews.length > 0
      ? (approvedReviews.reduce((s, r) => s + r.ratingValue, 0) / approvedReviews.length).toFixed(1)
      : null;

  const getProductRating = (productId: string) => {
    const revs = approvedReviews.filter((r) => r.productId === productId);
    if (revs.length === 0) return null;
    const avg = revs.reduce((s, r) => s + r.ratingValue, 0) / revs.length;
    return { avg: avg.toFixed(1), count: revs.length };
  };

  const handleNewsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setNewsFeedback({ ok: false, msg: 'Consent checkbox is required.' });
      return;
    }
    const res = subscribeNewsletter(email, topics);
    setNewsFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) setEmail('');
  };

  return (
    <StorefrontLayout>
      {/* R01 Attractive Hero Banner */}
      {heroConfig.visible && (
        <section className="bg-dark-surface text-dark-on-surface border-b border-dark-outline-variant">
          <div className="max-w-[1280px] mx-auto px-gutter-md md:px-gutter-xl py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 flex flex-col gap-5">
              <span className="font-label text-label-sm text-solar-gold uppercase">{heroConfig.badge}</span>
              <h1 className="font-display text-display-md-mobile md:text-display-lg text-dark-on-surface text-balance">
                {heroConfig.headline}
              </h1>
              <p className="font-body text-body-lg text-dark-on-surface-variant max-w-xl">
                {heroConfig.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('shop')}
                  className="rounded-full bg-solar-gold text-dark-on-primary px-7 py-3 font-label text-label-lg hover:bg-antique-gold transition-colors whitespace-nowrap"
                >
                  {heroConfig.primaryCtaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('shop', { categoryFilter: 'Rudraksh' })}
                  className="rounded-full border border-solar-gold text-solar-gold px-7 py-3 font-label text-label-lg hover:bg-dark-primary-container transition-colors whitespace-nowrap"
                >
                  {heroConfig.secondaryCtaLabel}
                </button>
                {heroConfig.show3D && (
                  <button
                    type="button"
                    onClick={() => setHero3DActive((v) => !v)}
                    className="rounded-full border border-dark-outline px-5 py-3 font-label text-label-sm text-aqua hover:border-aqua transition-colors whitespace-nowrap"
                  >
                    {hero3DActive ? 'Show Studio Photo' : 'Inspect 3D Sacred Scene'}
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              {heroConfig.show3D && hero3DActive ? (
                <LazyThreeViewer
                  kind="yantra"
                  accentColor="#FFD66B"
                  heightClass="h-72 md:h-96"
                  fallback={
                    <SmartImage
                      imageKey="heroNavagraha"
                      alt="Curated Navagraha Sacred Artifacts"
                      className="w-full h-72 md:h-96 rounded-xl object-cover border border-dark-outline-variant"
                    />
                  }
                />
              ) : (
                <SmartImage
                  imageKey="heroNavagraha"
                  alt="Curated Navagraha Sacred Artifacts"
                  className="w-full h-72 md:h-96 rounded-xl object-cover border border-dark-outline-variant"
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* R03 Shop by Category — 6 Mandatory Tiles */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-12 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Explore Six Collections</span>
            <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">Shop by Category</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('product-on-demand')}
            className="font-label text-label-sm text-light-primary hover:underline self-start sm:self-auto"
          >
            Need a Custom Item? Product on Demand →
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {visibleCategories.map((cat) => {
            const count = publishedProducts.filter((p) => p.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate('shop', { categoryFilter: cat.id, subcategoryFilter: '' })}
                className="group rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden text-left hover:border-light-primary transition-colors flex flex-col"
              >
                <div className="relative overflow-hidden">
                  <SmartImage
                    imageKey={cat.imageKey}
                    alt={cat.label}
                    className="w-full h-36 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3.5 flex flex-col gap-1">
                  <h3 className="font-title text-title-md text-light-on-surface group-hover:text-light-primary">
                    {cat.label}
                  </h3>
                  <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                    {count > 0 ? `${count} listed` : 'Coming soon'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* R04 Best Sellers — Ratings ONLY from real approved reviews; variant items link cleanly */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl pb-12 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-light-outline-variant pb-4">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Customer Favourites</span>
            <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">Best Sellers</h2>
          </div>
          <button type="button" onClick={() => navigate('shop')} className="font-label text-label-lg text-light-primary hover:underline">
            Browse Full Catalogue →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {bestSellers.map((prod) => {
            const rating = getProductRating(prod.id);
            const hasMultiVariant = prod.variants.length > 1;
            const outOfStock = prod.stockStatus === 'out_of_stock' || prod.stock <= 0;
            const discPct = prod.mrp > prod.price ? Math.round(((prod.mrp - prod.price) / prod.mrp) * 100) : 0;

            return (
              <article key={prod.id} className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col">
                <button type="button" onClick={() => navigate('product', { productId: prod.id })} className="block w-full">
                  <SmartImage imageKey={prod.imageKey} alt={prod.name} className="w-full h-52 object-cover" />
                </button>
                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-primary">{prod.category}</span>
                    <button
                      type="button"
                      onClick={() => navigate('product', { productId: prod.id })}
                      className="text-left font-title text-title-md text-light-on-surface hover:text-light-primary"
                    >
                      {prod.name}
                    </button>
                    {rating && (
                      <span className="font-mono text-xs text-antique-gold tabular-nums">
                        {rating.avg} ★ ({rating.count} {rating.count === 1 ? 'review' : 'reviews'})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-title-md text-light-on-surface tabular-nums font-semibold">
                        {formatINR(prod.price)}
                      </span>
                      {prod.mrp > prod.price && (
                        <>
                          <span className="font-mono text-xs text-light-on-surface-variant line-through tabular-nums">
                            {formatINR(prod.mrp)}
                          </span>
                          <span className="font-label text-xs text-success">{discPct}% off</span>
                        </>
                      )}
                    </div>
                    {outOfStock ? (
                      <button
                        type="button"
                        disabled
                        className="w-full rounded-full bg-light-surface-container-high text-light-on-surface-variant py-2 font-label text-label-sm cursor-not-allowed"
                      >
                        Out of Stock
                      </button>
                    ) : hasMultiVariant ? (
                      <button
                        type="button"
                        onClick={() => navigate('product', { productId: prod.id })}
                        className="w-full rounded-full border border-light-primary text-light-primary py-2 font-label text-label-sm hover:bg-light-primary-container transition-colors"
                      >
                        Select Size / Mukhi
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(prod.id)}
                        className="w-full rounded-full bg-light-primary text-light-on-primary py-2 font-label text-label-sm hover:bg-light-secondary transition-colors"
                      >
                        Add to Cart
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* R05 New Arrivals */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl pb-12 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-light-outline-variant pb-4">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Fresh Studio Curations</span>
            <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">New Arrivals</h2>
          </div>
          <button type="button" onClick={() => navigate('shop')} className="font-label text-label-lg text-light-primary hover:underline">
            Shop New Releases →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {newArrivals.map((prod) => (
            <article key={prod.id} className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col">
              <div className="relative">
                <button type="button" onClick={() => navigate('product', { productId: prod.id })} className="block w-full">
                  <SmartImage imageKey={prod.imageKey} alt={prod.name} className="w-full h-48 object-cover" />
                </button>
                <span className="absolute top-3 left-3 rounded-full bg-light-primary text-light-on-primary px-3 py-1 font-label text-[11px]">
                  New Arrival
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-primary">{prod.category}</span>
                  <h3 className="font-title text-title-md text-light-on-surface">{prod.name}</h3>
                  <p className="font-body text-xs text-light-on-surface-variant line-clamp-2">{prod.subtitle}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
                  <span className="font-mono text-title-md text-light-on-surface tabular-nums font-semibold">
                    {formatINR(prod.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('product', { productId: prod.id })}
                    className="rounded-full bg-light-primary-container text-light-on-primary-container px-4 py-1.5 font-label text-label-sm hover:bg-light-primary hover:text-light-on-primary transition-colors"
                  >
                    View Product
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* R06 Featured Products — 4 Groups including exact AMMOGH™ + Optional 3D Spotlight */}
      <section className="bg-light-surface-container-low border-y border-light-outline-variant py-12">
        <div className="max-w-[1280px] mx-auto px-gutter-md md:px-gutter-xl flex flex-col gap-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <span className="font-label text-label-sm text-light-primary uppercase">Curated Collections</span>
              <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">Featured Collections</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {featuredGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setFeaturedGroupTab(g);
                    setSpotlight3D(false);
                  }}
                  className={
                    featuredGroupTab === g
                      ? 'rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm whitespace-nowrap'
                      : 'rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap'
                  }
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {spotlightProd && (
              <div className="lg:col-span-6 rounded-xl bg-light-surface border border-light-outline-variant p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-light-primary uppercase">
                    {featuredGroupTab} Spotlight
                  </span>
                  <button
                    type="button"
                    onClick={() => setSpotlight3D((v) => !v)}
                    className="rounded-full border border-light-outline-variant px-3 py-1 font-label text-xs hover:bg-light-primary-container"
                  >
                    {spotlight3D ? 'Show Studio Photo' : 'Rotate in 3D'}
                  </button>
                </div>

                {spotlight3D ? (
                  <LazyThreeViewer
                    kind={spotlightProd.threeModelKind ?? 'rudraksha'}
                    accentColor="#D8B45B"
                    heightClass="h-64 md:h-80"
                    fallback={
                      <SmartImage imageKey={spotlightProd.imageKey} alt={spotlightProd.name} className="w-full h-64 md:h-80 rounded-lg object-cover" />
                    }
                  />
                ) : (
                  <SmartImage imageKey={spotlightProd.imageKey} alt={spotlightProd.name} className="w-full h-64 md:h-80 rounded-lg object-cover" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-title text-title-lg text-light-on-surface">{spotlightProd.name}</h3>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums">{formatINR(spotlightProd.price)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('product', { productId: spotlightProd.id })}
                      className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm"
                    >
                      Inspect Item
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('shop', { featuredGroup: featuredGroupTab, categoryFilter: 'All' })}
                      className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm"
                    >
                      Collection →
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(groupProducts.length > 0 ? groupProducts : publishedProducts.slice(0, 2)).map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl bg-light-surface border border-light-outline-variant p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <SmartImage imageKey={item.imageKey} alt={item.name} className="w-16 h-16 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0">
                      <span className="font-label text-[11px] text-light-primary uppercase">{item.brand ?? 'Studio'}</span>
                      <h4 className="font-title text-title-md text-light-on-surface truncate">{item.name}</h4>
                      <span className="font-mono text-sm text-light-on-surface-variant tabular-nums">{formatINR(item.price)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('product', { productId: item.id })}
                    className="w-full rounded-full border border-light-outline-variant py-2 font-label text-label-sm hover:bg-light-primary-container"
                  >
                    Explore Variant &amp; Specs
                  </button>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* R07 Vaidik Vidhya Consultation Section */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-12 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Vaidik Vidhya Practitioners</span>
            <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">1-to-1 Consultations</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('navagraha')}
            className="font-label text-label-sm text-light-primary hover:underline"
          >
            Explore Navagraha Graha Hub →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {consultationServices
            .filter((s) => s.visible)
            .map((svc) => (
              <article
                key={svc.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface p-6 flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-primary uppercase">{svc.durationMinutes} Mins</span>
                    <span className="font-mono text-title-md text-light-on-surface tabular-nums font-semibold">
                      {formatINR(svc.price)}
                    </span>
                  </div>
                  <h3 className="font-title text-title-lg text-light-on-surface">{svc.id}</h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">{svc.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('astrology', { consultationService: svc.id })}
                  className="w-full rounded-full bg-light-primary text-light-on-primary py-2.5 font-label text-label-sm hover:bg-light-secondary transition-colors"
                >
                  Book Consultation
                </button>
              </article>
            ))}
        </div>
      </section>

      {/* R08 Genuine Customer Reviews */}
      {approvedReviews.length > 0 && (
        <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl pb-12 flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="font-label text-label-sm text-light-primary uppercase">Real Customer Feedback</span>
              <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">Customer Reviews</h2>
            </div>
            {avgRating && (
              <span className="rounded-full bg-light-primary-container text-light-on-primary-container px-4 py-1.5 font-mono text-mono-md tabular-nums">
                {avgRating} ★ Average ({approvedReviews.length} approved reviews)
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {approvedReviews.slice(0, 3).map((rev) => (
              <article key={rev.id} className="rounded-xl border border-light-outline-variant bg-light-surface p-6 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-md text-antique-gold tabular-nums">{rev.rating}</span>
                    {rev.verifiedPurchase && (
                      <span className="rounded-full bg-success/10 text-success px-2.5 py-0.5 font-label text-[11px]">
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant">“{rev.comment}”</p>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-light-on-surface-variant pt-2 border-t border-light-outline-variant">
                  <span className="font-title text-title-md text-light-on-surface">{rev.customerName}</span>
                  <span>{rev.date}</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* R09 Why Choose Us — Strictly honest admin-editable trust section */}
      <section className="bg-light-surface-container-low border-y border-light-outline-variant py-12">
        <div className="max-w-[1280px] mx-auto px-gutter-md md:px-gutter-xl flex flex-col gap-6">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Studio Commitments</span>
            <h2 className="font-headline text-headline-lg text-light-on-surface mt-1">Why Choose Astro Logical™</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {whyChooseUs
              .filter((w) => w.visible)
              .map((w) => (
                <div key={w.id} className="rounded-xl bg-light-surface border border-light-outline-variant p-5 flex items-start gap-4">
                  <span className="w-10 h-10 rounded-full bg-light-primary-container text-light-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {w.icon}
                    </span>
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="font-title text-title-md text-light-on-surface">{w.title}</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">{w.description}</p>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* R11 Homepage Newsletter + Knowledge Portal Links */}
      <section className="max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-12 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleNewsSubmit}
          className="lg:col-span-7 rounded-xl bg-light-primary-container p-6 md:p-8 flex flex-col gap-4"
        >
          <span className="font-label text-label-sm text-light-on-primary-container uppercase">Stay Connected</span>
          <h2 className="font-headline text-headline-md text-light-on-primary-container">
            Join the ASTROVIDYA Dispatch List
          </h2>
          <p className="font-body text-body-md text-light-on-primary-container">
            Choose what updates you receive: new lab-verified collections, festive offers, and Vedic guides.
          </p>
          <div className="flex flex-wrap gap-3 text-xs font-label text-light-on-primary-container">
            {['New products', 'Offers', 'New collections', 'Astrology & numerology updates'].map((topic) => (
              <label key={topic} className="inline-flex items-center gap-1.5 bg-light-surface/80 px-3 py-1.5 rounded-full">
                <input
                  type="checkbox"
                  checked={topics.includes(topic)}
                  onChange={() =>
                    setTopics((prev) => (prev.includes(topic) ? prev.filter((x) => x !== topic) : [...prev, topic]))
                  }
                  className="rounded border-light-outline text-light-primary"
                />
                <span>{topic}</span>
              </label>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              required
              className="flex-1 rounded-full border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg hover:bg-light-secondary whitespace-nowrap"
            >
              Subscribe
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-body text-light-on-primary-container">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="rounded border-light-outline text-light-primary"
            />
            <span>Consent to receive emails (unsubscribe link included in every email).</span>
          </label>
          {newsFeedback && (
            <p className={`font-mono text-mono-md ${newsFeedback.ok ? 'text-success' : 'text-error'}`}>{newsFeedback.msg}</p>
          )}
        </form>

        <div className="lg:col-span-5 rounded-xl bg-light-surface border border-light-outline-variant p-6 md:p-8 flex flex-col justify-between gap-4">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Knowledge &amp; Custom Orders</span>
            <h2 className="font-headline text-headline-md text-light-on-surface mt-1">Explore Tools &amp; Custom Sourcing</h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-2">
              Calculate your Mulank root number, inspect the 3D Navagraha planetary map, or submit a made-to-order specification.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate('navagraha')}
              className="rounded-lg border border-light-outline-variant p-3 text-left font-label text-label-sm hover:border-light-primary"
            >
              Navagraha Hub →
            </button>
            <button
              type="button"
              onClick={() => navigate('numerology')}
              className="rounded-lg border border-light-outline-variant p-3 text-left font-label text-label-sm hover:border-light-primary"
            >
              Mulank Calculator →
            </button>
            <button
              type="button"
              onClick={() => navigate('journal')}
              className="rounded-lg border border-light-outline-variant p-3 text-left font-label text-label-sm hover:border-light-primary"
            >
              Vedic Journal →
            </button>
            <button
              type="button"
              onClick={() => navigate('product-on-demand')}
              className="rounded-lg border border-light-primary bg-light-primary-container/50 p-3 text-left font-label text-label-sm text-light-primary"
            >
              Product on Demand →
            </button>
          </div>
        </div>
      </section>
    </StorefrontLayout>
  );
};
