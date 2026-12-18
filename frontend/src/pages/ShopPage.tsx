import React, { useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';
import { ProductCategory } from '../types/store';

export const ShopPage: React.FC = () => {
  const {
    products,
    categories,
    reviews,
    wishlist,
    toggleWishlist,
    addToCart,
    navigate,
    searchQuery,
    setSearchQuery,
    selectedCategoryFilter,
    setSelectedCategoryFilter,
    selectedSubcategoryFilter,
    setSelectedSubcategoryFilter,
    selectedFeaturedGroup,
    setSelectedFeaturedGroup,
  } = useStore();

  const [priceCap, setPriceCap] = useState<number>(60000);
  const [selectedMukhi, setSelectedMukhi] = useState<number | 'All'>('All');
  const [selectedBeadMm, setSelectedBeadMm] = useState<number | 'All'>('All');
  const [availabilityOnly, setAvailabilityOnly] = useState<boolean>(false);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortOrder, setSortOrder] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>('featured');

  const visibleCategories = categories.filter((c) => c.visible).sort((a, b) => a.order - b.order);
  const categoryOptions: ('All' | ProductCategory)[] = ['All', ...visibleCategories.map((c) => c.id)];

  const activeCategoryConfig = visibleCategories.find((c) => c.id === selectedCategoryFilter);

  const getProductAvgRating = (productId: string) => {
    const revs = reviews.filter((r) => r.productId === productId && r.status === 'Approved');
    if (revs.length === 0) return { avg: 0, count: 0 };
    return {
      avg: revs.reduce((s, r) => s + r.ratingValue, 0) / revs.length,
      count: revs.length,
    };
  };

  const filtered = products
    .filter((p) => p.publishStatus === 'published')
    .filter((p) => {
      if (selectedCategoryFilter !== 'All' && p.category !== selectedCategoryFilter) return false;
      if (selectedSubcategoryFilter && p.subcategory !== selectedSubcategoryFilter) return false;
      if (selectedFeaturedGroup && p.featuredGroup !== selectedFeaturedGroup) return false;
      if (p.price > priceCap) return false;
      if (availabilityOnly && (p.stock <= 0 || p.stockStatus === 'out_of_stock')) return false;

      if (selectedMukhi !== 'All') {
        const hasMukhi = p.variants.some((v) => v.mukhi === selectedMukhi) || p.name.includes(`${selectedMukhi} Mukhi`);
        if (!hasMukhi) return false;
      }

      if (selectedBeadMm !== 'All') {
        const hasSize = p.variants.some((v) => v.beadSizeMm === selectedBeadMm);
        if (!hasSize) return false;
      }

      if (minRating > 0) {
        const { avg, count } = getProductAvgRating(p.id);
        if (count === 0 || avg < minRating) return false;
      }

      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const hits =
          p.name.toLowerCase().includes(q) ||
          p.graha.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q)) ||
          p.variants.some((v) => v.label.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q));
        if (!hits) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortOrder === 'price-asc') return a.price - b.price;
      if (sortOrder === 'price-desc') return b.price - a.price;
      if (sortOrder === 'newest') return Number(Boolean(b.isNewArrival)) - Number(Boolean(a.isNewArrival));
      return Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller));
    });

  const resetAllFilters = () => {
    setSelectedCategoryFilter('All');
    setSelectedSubcategoryFilter('');
    setSelectedFeaturedGroup('');
    setSearchQuery('');
    setPriceCap(60000);
    setSelectedMukhi('All');
    setSelectedBeadMm('All');
    setAvailabilityOnly(false);
    setMinRating(0);
  };

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-light-outline-variant pb-6">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">
              {selectedFeaturedGroup || selectedCategoryFilter} · Lab-Verified Catalogue
            </span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
              Sacred Artifacts &amp; Jyotish Ratna
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="flex-1 md:w-64 relative">
              <span
                className="material-symbols-outlined text-title-md text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 5 Mukhi, 8mm, Pukhraj, SKU..."
                className="w-full rounded-full border border-light-outline-variant bg-light-surface pl-10 pr-4 py-2 font-body text-body-md focus:border-light-primary focus:outline-none"
              />
            </div>
            <select
              aria-label="Sort products"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
              className="rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-label text-label-sm focus:border-light-primary focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="newest">Sort: New Arrivals</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Six Category Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {categoryOptions.map((cat) => {
            const active = selectedCategoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategoryFilter(cat);
                  setSelectedSubcategoryFilter('');
                  setSelectedFeaturedGroup('');
                }}
                className={
                  active
                    ? 'rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm whitespace-nowrap shrink-0'
                    : 'rounded-full border border-light-outline-variant bg-light-surface text-light-on-surface-variant px-4 py-2 font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap shrink-0'
                }
              >
                {cat}
              </button>
            );
          })}
          {selectedFeaturedGroup && (
            <button
              type="button"
              onClick={() => setSelectedFeaturedGroup('')}
              className="rounded-full bg-light-primary-container text-light-on-primary-container px-4 py-2 font-label text-label-sm whitespace-nowrap"
            >
              {selectedFeaturedGroup} ×
            </button>
          )}
        </div>

        {/* Subcategory pills when a category is selected */}
        {activeCategoryConfig && activeCategoryConfig.subcategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant mr-1">Subcategory:</span>
            <button
              type="button"
              onClick={() => setSelectedSubcategoryFilter('')}
              className={`rounded-lg px-3 py-1 font-body text-xs ${
                !selectedSubcategoryFilter ? 'bg-light-primary-container text-light-primary font-semibold' : 'bg-light-surface-container-low'
              }`}
            >
              All {activeCategoryConfig.label}
            </button>
            {activeCategoryConfig.subcategories.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setSelectedSubcategoryFilter(sub)}
                className={`rounded-lg px-3 py-1 font-body text-xs ${
                  selectedSubcategoryFilter === sub ? 'bg-light-primary-container text-light-primary font-semibold' : 'bg-light-surface-container-low'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        {/* Sidebar Filters + Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant p-5 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-light-on-surface">Refine Catalogue</h2>
              <button type="button" onClick={resetAllFilters} className="font-label text-label-sm text-light-primary hover:underline">
                Reset
              </button>
            </div>

            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between font-label text-label-sm">
                <span>Max Price</span>
                <span className="font-mono tabular-nums">{formatINR(priceCap)}</span>
              </div>
              <input
                type="range"
                min={1000}
                max={60000}
                step={500}
                value={priceCap}
                onChange={(e) => setPriceCap(Number(e.target.value))}
                className="accent-light-primary"
              />
            </label>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm">Rudraksh Mukhi</span>
              <div className="flex flex-wrap gap-1.5">
                {(['All', 1, 5, 7] as const).map((m) => (
                  <button
                    key={String(m)}
                    type="button"
                    onClick={() => setSelectedMukhi(m)}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs ${
                      selectedMukhi === m ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface border border-light-outline-variant'
                    }`}
                  >
                    {m === 'All' ? 'Any' : `${m} Mukhi`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-sm">Bead Size (mm)</span>
              <div className="flex flex-wrap gap-1.5">
                {(['All', 6, 8, 10, 12, 14] as const).map((mm) => (
                  <button
                    key={String(mm)}
                    type="button"
                    onClick={() => setSelectedBeadMm(mm)}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs ${
                      selectedBeadMm === mm ? 'bg-light-primary text-light-on-primary' : 'bg-light-surface border border-light-outline-variant'
                    }`}
                  >
                    {mm === 'All' ? 'Any' : `${mm} mm`}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 font-body text-body-md">
              <input
                type="checkbox"
                checked={availabilityOnly}
                onChange={(e) => setAvailabilityOnly(e.target.checked)}
                className="rounded border-light-outline text-light-primary"
              />
              <span>In Stock Only</span>
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm">Minimum Verified Rating</span>
              <select
                value={minRating}
                onChange={(e) => setMinRating(Number(e.target.value))}
                className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
              >
                <option value={0}>Any Rating</option>
                <option value={4}>4.0 ★ &amp; above</option>
                <option value={5}>5.0 ★ Only</option>
              </select>
            </div>

            <div className="border-t border-light-outline-variant pt-4 flex flex-col gap-2">
              <span className="font-label text-label-sm text-light-primary">Custom Sourcing</span>
              <p className="font-body text-xs text-light-on-surface-variant">
                Seeking 1–24 Mukhi rarity or bespoke sizing not listed?
              </p>
              <button
                type="button"
                onClick={() => navigate('product-on-demand')}
                className="rounded-full border border-light-primary text-light-primary py-2 font-label text-label-sm hover:bg-light-primary-container"
              >
                Request Product on Demand
              </button>
            </div>
          </aside>

          <div className="lg:col-span-9">
            {filtered.length === 0 ? (
              <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-12 text-center flex flex-col items-center gap-3">
                <h2 className="font-headline text-headline-md">No Matching Products</h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Try widening your price ceiling or clearing Mukhi / bead-size filters.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((prod) => {
                  const wished = wishlist.includes(prod.id);
                  const { avg, count } = getProductAvgRating(prod.id);
                  const outOfStock = prod.stock <= 0 || prod.stockStatus === 'out_of_stock';
                  const hasVariants = prod.variants.length > 1;
                  const discPct = prod.mrp > prod.price ? Math.round(((prod.mrp - prod.price) / prod.mrp) * 100) : 0;

                  return (
                    <article key={prod.id} className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col">
                      <div className="relative">
                        <button type="button" onClick={() => navigate('product', { productId: prod.id })} className="block w-full">
                          <SmartImage imageKey={prod.imageKey} alt={prod.name} className="w-full h-52 object-cover" />
                        </button>
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          {prod.isNewArrival && (
                            <span className="rounded-full bg-light-primary text-light-on-primary px-2.5 py-0.5 font-label text-[11px]">
                              New Arrival
                            </span>
                          )}
                          {outOfStock && (
                            <span className="rounded-full bg-error text-light-on-primary px-2.5 py-0.5 font-label text-[11px]">
                              Out of Stock
                            </span>
                          )}
                          {!outOfStock && prod.stockStatus === 'pre_order' && (
                            <span className="rounded-full bg-antique-gold text-space-black px-2.5 py-0.5 font-label text-[11px]">
                              Pre-Order
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(prod.id)}
                          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-light-surface/90 border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:text-error transition-colors"
                        >
                          <span className="material-symbols-outlined text-title-md">
                            {wished ? 'favorite' : 'favorite_border'}
                          </span>
                        </button>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-label text-label-sm text-light-primary">{prod.category}</span>
                            <span className="font-mono text-[11px] text-light-on-surface-variant">{prod.sku}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('product', { productId: prod.id })}
                            className="text-left font-title text-title-md text-light-on-surface hover:text-light-primary"
                          >
                            {prod.name}
                          </button>
                          <p className="font-body text-xs text-light-on-surface-variant">{prod.subtitle}</p>
                          {count > 0 && (
                            <span className="font-mono text-xs text-antique-gold tabular-nums">
                              {avg.toFixed(1)} ★ ({count})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col gap-3 pt-3 border-t border-light-outline-variant">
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
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigate('product', { productId: prod.id })}
                              className="flex-1 rounded-full border border-light-outline-variant py-2 font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
                            >
                              {hasVariants ? 'Select Options' : 'Details'}
                            </button>
                            {!outOfStock && !hasVariants && (
                              <button
                                type="button"
                                onClick={() => addToCart(prod.id)}
                                className="flex-1 rounded-full bg-light-primary text-light-on-primary py-2 font-label text-label-sm hover:bg-light-secondary whitespace-nowrap"
                              >
                                Add to Cart
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </StorefrontLayout>
  );
};
