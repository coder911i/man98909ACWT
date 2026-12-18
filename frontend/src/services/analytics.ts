import { PageRoute, Product } from '../types/store';

export type GA4EventName =
  | 'page_view'
  | 'view_item'
  | 'add_to_cart'
  | 'begin_checkout'
  | 'purchase'
  | 'book_consultation'
  | 'newsletter_subscribe'
  | 'submit_pod_request';

export function trackAnalyticsEvent(name: GA4EventName, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  };
  const payload = { event: name, ...params, timestamp: new Date().toISOString() };
  if (Array.isArray(w.dataLayer)) {
    w.dataLayer.push(payload);
  }
  if (typeof w.gtag === 'function') {
    w.gtag('event', name, params);
  }
}

export interface PageSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
}

export function applySeoHead(meta: PageSeoMeta, schemas: Record<string, unknown>[]): void {
  if (typeof document === 'undefined') return;
  document.title = meta.title;
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) descEl.setAttribute('content', meta.description);
  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', meta.title);
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', meta.description);

  let linkCanonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!linkCanonical) {
    linkCanonical = document.createElement('link');
    linkCanonical.rel = 'canonical';
    document.head.appendChild(linkCanonical);
  }
  linkCanonical.href = `${window.location.origin}/#${meta.canonicalPath}`;

  let scriptEl = document.getElementById('astro-structured-data') as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = 'astro-structured-data';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': schemas,
  });
}

export function buildOrganizationSchema(supportEmail: string, dispatchAddress: string) {
  return {
    '@type': 'Organization',
    name: 'Astro Logical™ Solutions (ASTROVIDYA)',
    url: typeof window !== 'undefined' ? window.location.origin : 'https://astrologicalsolutions.in',
    email: supportEmail,
    address: {
      '@type': 'PostalAddress',
      streetAddress: dispatchAddress,
      addressLocality: 'Muzaffarnagar',
      addressRegion: 'Uttar Pradesh',
      postalCode: '251001',
      addressCountry: 'IN',
    },
  };
}

export function buildBreadcrumbSchema(route: PageRoute, label: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://astrologicalsolutions.in';
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/#/home` },
      { '@type': 'ListItem', position: 2, name: label, item: `${origin}/#/${route}` },
    ],
  };
}

export function buildProductSchema(product: Product, averageRating: number | null, reviewCount: number) {
  const schema: Record<string, unknown> = {
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    description: product.description,
    category: product.category,
    brand: { '@type': 'Brand', name: product.brand || 'Astro Logical™' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: product.price,
      availability:
        product.stockStatus === 'out_of_stock' || product.stock <= 0
          ? 'https://schema.org/OutOfStock'
          : product.stockStatus === 'pre_order'
          ? 'https://schema.org/PreOrder'
          : 'https://schema.org/InStock',
    },
  };
  if (averageRating && reviewCount > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: averageRating.toFixed(1),
      reviewCount,
    };
  }
  return schema;
}
