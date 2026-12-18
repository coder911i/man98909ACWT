import React from 'react';
import { SmartImage } from '../components/SmartImage';
import { StorefrontLayout } from '../components/StorefrontLayout';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../data/seedData';

export const ArticleDetailPage: React.FC = () => {
  const { articles, selectedArticleSlug, products, navigate } = useStore();
  const article = articles.find((a) => a.slug === selectedArticleSlug) ?? articles[0];
  const relatedProduct = products.find((p) => p.id === article.relatedProductId) ?? products[0];

  return (
    <StorefrontLayout>
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-gutter-md md:px-gutter-xl py-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Article Body */}
        <article className="lg:col-span-8 flex flex-col gap-6">
          <button
            type="button"
            onClick={() => navigate('journal')}
            className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-primary hover:underline self-start"
          >
            <span className="material-symbols-outlined text-label-sm" aria-hidden="true">
              arrow_back
            </span>
            Back to Vedic Journal
          </button>

          <header className="flex flex-col gap-3">
            <span className="font-label text-label-sm text-light-primary uppercase">
              {article.categoryLabel} · {article.readTime}
            </span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              {article.title}
            </h1>
            <div className="flex flex-wrap items-center gap-4 font-mono text-mono-md text-light-on-surface-variant">
              <span>By {article.author}</span>
              <span>·</span>
              <span>ISO 9001 Lab Standard</span>
            </div>
          </header>

          <SmartImage
            imageKey={article.imageKey}
            alt={article.title}
            className="w-full h-72 md:h-96 rounded-xl object-cover border border-light-outline-variant"
          />

          <div className="flex flex-col gap-5 font-body text-body-lg text-light-on-surface">
            <p className="text-light-on-surface-variant">{article.excerpt}</p>

            {article.sections.map((sec) => (
              <div key={sec.heading} className="flex flex-col gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface pt-2">{sec.heading}</h2>
                <p className="text-light-on-surface-variant">{sec.body}</p>
              </div>
            ))}

            <div className="rounded-xl bg-light-primary-container p-6 flex flex-col gap-2 my-2">
              <span className="font-label text-label-sm text-light-on-primary-container uppercase">Lab Assurance</span>
              <p className="font-body text-body-md text-light-on-primary-container">{article.callout}</p>
            </div>
          </div>
        </article>

        {/* Sidebar: Related Product */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <div className="sticky top-28 rounded-xl border border-light-outline-variant bg-light-surface-container-low p-6 flex flex-col gap-4">
            <span className="font-label text-label-sm text-light-primary uppercase">Featured in This Guide</span>
            <SmartImage
              imageKey={relatedProduct.imageKey}
              alt={relatedProduct.name}
              className="w-full h-48 rounded-lg object-cover"
            />
            <h2 className="font-title text-title-lg text-light-on-surface">{relatedProduct.name}</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">{relatedProduct.description}</p>
            <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
              {formatINR(relatedProduct.price)}
            </span>
            <button
              type="button"
              onClick={() => navigate('product', { productId: relatedProduct.id })}
              className="w-full text-center rounded-full bg-light-primary text-light-on-primary py-3 font-label text-label-lg hover:bg-light-secondary transition-colors"
            >
              View Product &amp; Lab Report
            </button>
          </div>
        </aside>
      </main>
    </StorefrontLayout>
  );
};
