import React, { useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';

export const JournalListingPage: React.FC = () => {
  const { articles, navigate } = useStore();
  const [catFilter, setCatFilter] = useState<'all' | 'rudraksha' | 'gemstones' | 'rituals'>('all');

  const liveArticles = articles.filter((a) => a.status === 'Live');
  const filtered = catFilter === 'all' ? liveArticles : liveArticles.filter((a) => a.category === catFilter);
  const featured = filtered.find((a) => a.featured) ?? filtered[0];
  const gridArticles = filtered.filter((a) => a.id !== featured?.id);

  const filters: { id: 'all' | 'rudraksha' | 'gemstones' | 'rituals'; label: string }[] = [
    { id: 'all', label: 'All Articles' },
    { id: 'rudraksha', label: 'Rudraksha' },
    { id: 'gemstones', label: 'Gemstones' },
    { id: 'rituals', label: 'Rituals' },
  ];

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 flex flex-col gap-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="font-label text-label-sm text-light-primary uppercase">Editorial &amp; Research</span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface mt-1">
              The Vedic Journal
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-2 max-w-2xl">
              Authentic guides on Rudraksha verification, Ratna certification, and traditional rituals by Maniesh RK
              Sharma.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {filters.map((f) => {
              const active = catFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCatFilter(f.id)}
                  className={
                    active
                      ? 'rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm whitespace-nowrap shrink-0'
                      : 'rounded-full border border-light-outline-variant bg-light-surface text-light-on-surface-variant px-4 py-2 font-label text-label-sm hover:bg-light-primary-container whitespace-nowrap shrink-0'
                  }
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Featured Article */}
        {featured && (
          <article className="rounded-xl border border-light-outline-variant bg-light-surface-container-low overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <SmartImage
                imageKey={featured.imageKey}
                alt={featured.title}
                className="w-full h-72 lg:h-full object-cover"
              />
            </div>
            <div className="lg:col-span-6 p-6 md:p-10 flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-3">
                <span className="font-label text-label-sm text-light-primary uppercase">
                  Featured Guide · {featured.readTime}
                </span>
                <h2 className="font-display text-display-md-mobile md:text-headline-lg text-light-on-surface">
                  {featured.title}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">{featured.excerpt}</p>
              </div>
              <div className="flex items-center justify-between gap-4 pt-4 border-t border-light-outline-variant">
                <span className="font-mono text-mono-md text-light-on-surface-variant">By {featured.author}</span>
                <button
                  type="button"
                  onClick={() => navigate('article', { articleSlug: featured.slug })}
                  className="rounded-full bg-light-primary text-light-on-primary px-6 py-2.5 font-label text-label-lg hover:bg-light-secondary whitespace-nowrap shrink-0"
                >
                  Read Article
                </button>
              </div>
            </div>
          </article>
        )}

        {/* Article Grid */}
        {gridArticles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {gridArticles.map((article) => (
              <article
                key={article.id}
                className="rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden flex flex-col"
              >
                <SmartImage
                  imageKey={article.imageKey}
                  alt={article.title}
                  className="w-full h-48 object-cover"
                />
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-sm text-light-primary">
                      {article.categoryLabel} · {article.readTime}
                    </span>
                    <h3 className="font-title text-title-lg text-light-on-surface">{article.title}</h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">{article.excerpt}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('article', { articleSlug: article.slug })}
                    className="font-label text-label-lg text-light-primary hover:underline self-start"
                  >
                    Read Full Guide
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </StorefrontLayout>
  );
};
