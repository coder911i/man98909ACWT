import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { PageRoute, ProductCategory } from '../types/store';

interface StorefrontLayoutProps {
  children: React.ReactNode;
  hideFooter?: boolean;
}

export const StorefrontLayout: React.FC<StorefrontLayoutProps> = ({ children, hideFooter = false }) => {
  const {
    route,
    navigate,
    cart,
    wishlist,
    products,
    categories,
    searchQuery,
    setSearchQuery,
    profile,
    whatsappConfig,
    subscribeNewsletter,
    lastMiniCartToast,
    dismissMiniCartToast,
  } = useStore();

  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [waTopic, setWaTopic] = useState<'Product Guidance' | 'Order Status' | 'Payment & Refunds' | 'Consultation'>('Product Guidance');
  const [waNote, setWaNote] = useState('');

  // Footer Newsletter state
  const [footerEmail, setFooterEmail] = useState('');
  const [footerConsent, setFooterConsent] = useState(true);
  const [footerTopics, setFooterTopics] = useState<string[]>(['New products', 'Offers']);
  const [footerFeedback, setFooterFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const accountRef = useRef<HTMLDivElement>(null);
  const shopMenuRef = useRef<HTMLDivElement>(null);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const visibleCategories = categories.filter((c) => c.visible).sort((a, b) => a.order - b.order);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
      if (shopMenuRef.current && !shopMenuRef.current.contains(e.target as Node)) {
        setShopMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const searchResults = searchQuery.trim()
    ? products
        .filter((p) => p.publishStatus === 'published')
        .filter(
          (p) =>
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.graha.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
        )
    : products.filter((p) => p.publishStatus === 'published').slice(0, 4);

  const goShopCategory = (cat: 'All' | ProductCategory, sub = '') => {
    setShopMenuOpen(false);
    setMobileMenuOpen(false);
    navigate('shop', { categoryFilter: cat, subcategoryFilter: sub, featuredGroup: '' });
  };

  const handleFooterNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!footerConsent) {
      setFooterFeedback({ ok: false, msg: 'Please tick the consent box to subscribe.' });
      return;
    }
    const res = subscribeNewsletter(footerEmail, footerTopics);
    setFooterFeedback({ ok: res.ok, msg: res.message });
    if (res.ok) setFooterEmail('');
  };

  const toggleTopic = (topic: string) => {
    setFooterTopics((prev) => (prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]));
  };

  const waPresetReplies: Record<typeof waTopic, string> = {
    'Product Guidance': 'Share your preferred Mukhi, bead diameter (mm), or gemstone carat for studio lab guidance.',
    'Order Status': 'Share your #ALS order number to receive live Shiprocket AWB & QC tracking status.',
    'Payment & Refunds': 'Need help with a UPI retry, GST invoice copy, or 7-day sealed return? Message our billing desk.',
    Consultation: 'Book 1-to-1 Astrology, Numerology, Mobile Numerology, or Vastu with Acharya Maniesh RK Sharma.',
  };

  const waLinkHref = `https://wa.me/${whatsappConfig.phoneNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
    `${whatsappConfig.defaultMessage} [${waTopic}]${waNote.trim() ? `: ${waNote.trim()}` : ''}`
  )}`;

  const navLinkClass = (active: boolean) =>
    `font-label text-label-sm whitespace-nowrap shrink-0 transition-colors py-1 ${
      active ? 'text-light-primary border-b-2 border-light-primary' : 'text-light-on-surface-variant hover:text-light-primary'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Sticky Header — Exact PRD Primary Navigation Order */}
      <header className="sticky top-0 z-30 bg-light-surface border-b border-light-outline-variant">
        <div className="max-w-[1320px] mx-auto px-gutter-md md:px-gutter-xl h-20 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2 shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-full pr-1"
          >
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-light-primary-container flex items-center justify-center text-light-primary shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                wb_sunny
              </span>
            </span>
            <span className="font-headline text-title-md sm:text-title-lg text-light-on-surface whitespace-nowrap shrink-0">
              Astro Logical™
            </span>
          </button>

          {/* PRD Primary Nav: Home, Shop, Astrology, Numerology, Vastu, About Us, Contact Us, My Account, Cart */}
          <nav className="hidden xl:flex items-center gap-5" aria-label="Primary Navigation">
            <button type="button" onClick={() => navigate('home')} className={navLinkClass(route === 'home')}>
              Home
            </button>

            <div className="relative" ref={shopMenuRef}>
              <button
                type="button"
                onClick={() => setShopMenuOpen((v) => !v)}
                aria-expanded={shopMenuOpen}
                className={`${navLinkClass(['shop', 'product'].includes(route))} inline-flex items-center gap-0.5`}
              >
                <span>Shop</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {shopMenuOpen && (
                <div className="absolute left-0 mt-3 w-[680px] rounded-xl bg-light-surface border border-light-outline-variant shadow-xl p-5 z-50">
                  <div className="flex items-center justify-between border-b border-light-outline-variant pb-3 mb-4">
                    <div>
                      <span className="font-label text-label-sm text-light-primary uppercase">Six Certified Categories</span>
                      <p className="font-body text-body-md text-light-on-surface-variant text-xs">
                        Browse lab-tested collections or request bespoke craftsmanship
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setShopMenuOpen(false);
                          navigate('product-on-demand');
                        }}
                        className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap"
                      >
                        Product on Demand →
                      </button>
                      <button
                        type="button"
                        onClick={() => goShopCategory('All')}
                        className="rounded-full bg-light-primary text-light-on-primary px-3.5 py-1.5 font-label text-label-sm whitespace-nowrap"
                      >
                        View All
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    {visibleCategories.map((cat) => (
                      <div key={cat.id} className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => goShopCategory(cat.id)}
                          className="text-left font-title text-title-md text-light-on-surface hover:text-light-primary"
                        >
                          {cat.label}
                        </button>
                        <ul className="flex flex-col gap-1">
                          {cat.subcategories.map((sub) => (
                            <li key={sub}>
                              <button
                                type="button"
                                onClick={() => goShopCategory(cat.id, sub)}
                                className="text-left font-body text-xs text-light-on-surface-variant hover:text-light-primary"
                              >
                                {sub}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('astrology', { consultationService: 'Astrology' })}
              className={navLinkClass(route === 'astrology' || route === 'navagraha' || route === 'solar-system')}
            >
              Astrology
            </button>

            <button
              type="button"
              onClick={() => navigate('numerology', { consultationService: 'Numerology' })}
              className={navLinkClass(route === 'numerology')}
            >
              Numerology
            </button>

            <button
              type="button"
              onClick={() => navigate('vastu', { consultationService: 'Vastu' })}
              className={navLinkClass(route === 'vastu')}
            >
              Vastu
            </button>

            <button type="button" onClick={() => navigate('about')} className={navLinkClass(route === 'about')}>
              About Us
            </button>

            <button type="button" onClick={() => navigate('contact')} className={navLinkClass(route === 'contact')}>
              Contact Us
            </button>

            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                aria-expanded={accountOpen}
                className={`${navLinkClass(['profile', 'orders', 'wishlist', 'product-on-demand'].includes(route))} inline-flex items-center gap-1`}
              >
                <span>My Account</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  expand_more
                </span>
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-3 w-64 rounded-xl bg-light-surface border border-light-outline-variant shadow-lg py-2 z-50">
                  <div className="px-4 py-2 border-b border-light-outline-variant">
                    <p className="font-label text-label-sm text-light-on-surface">
                      {profile.isSignedIn ? `${profile.fullName} (${profile.authProvider})` : 'Guest Session'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate('profile');
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-on-surface hover:bg-light-primary-container flex items-center gap-2.5"
                  >
                    <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                      badge
                    </span>
                    Profile, Consultations &amp; Security
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate('orders');
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-on-surface hover:bg-light-primary-container flex items-center gap-2.5"
                  >
                    <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                      receipt_long
                    </span>
                    My Orders, Invoices &amp; Returns
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate('wishlist');
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-on-surface hover:bg-light-primary-container flex items-center gap-2.5"
                  >
                    <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                      favorite_border
                    </span>
                    My Wishlist ({wishlist.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate('product-on-demand');
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-on-surface hover:bg-light-primary-container flex items-center gap-2.5"
                  >
                    <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                      handyman
                    </span>
                    Product on Demand
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      navigate('faq');
                    }}
                    className="w-full px-4 py-2.5 text-left font-body text-body-md text-light-on-surface hover:bg-light-primary-container flex items-center gap-2.5"
                  >
                    <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                      help_outline
                    </span>
                    FAQ &amp; Policies
                  </button>
                  <div className="border-t border-light-outline-variant mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        navigate('admin-login');
                      }}
                      className="w-full px-4 py-2.5 text-left font-label text-label-sm text-light-primary hover:bg-light-primary-container flex items-center gap-2.5"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        admin_panel_settings
                      </span>
                      Studio Admin Portal
                    </button>
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Compact Utility Cluster: Search + Cart (exact PRD text + badge) + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0 mr-3 md:mr-5">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search Catalogue"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-primary-container transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                search
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('cart')}
              aria-label={`Cart with ${cartCount} items`}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                route === 'cart'
                  ? 'border-light-primary bg-light-primary text-light-on-primary'
                  : 'border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-primary-container'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                shopping_bag
              </span>
              <span>Cart</span>
              <span
                className={`inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full font-mono text-[11px] tabular-nums ${
                  route === 'cart' ? 'bg-light-surface text-light-primary' : 'bg-light-primary text-light-on-primary'
                }`}
              >
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="xl:hidden mr-4 sm:mr-6 inline-flex items-center justify-center w-9 h-9 rounded-full border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-primary-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-light-outline-variant bg-light-surface px-gutter-md py-4 flex flex-col gap-1.5 max-h-[80vh] overflow-y-auto">
            {(
              [
                { label: 'Home', route: 'home' },
                { label: 'Shop All Products', route: 'shop' },
                { label: 'Astrology & Navagraha', route: 'astrology' },
                { label: 'Numerology', route: 'numerology' },
                { label: 'Vastu', route: 'vastu' },
                { label: 'About Us', route: 'about' },
                { label: 'Contact Us', route: 'contact' },
                { label: 'My Account & Consultations', route: 'profile' },
                { label: 'My Orders & Invoices', route: 'orders' },
                { label: 'Product on Demand', route: 'product-on-demand' },
              ] as { label: string; route: PageRoute }[]
            ).map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(item.route);
                }}
                className={`text-left px-3.5 py-2.5 rounded-lg font-label text-label-lg ${
                  route === item.route
                    ? 'bg-light-primary-container text-light-on-primary-container'
                    : 'text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-light-outline-variant grid grid-cols-2 gap-2">
              {visibleCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goShopCategory(c.id)}
                  className="text-left px-3 py-2 rounded-md bg-light-surface-container-low font-label text-label-sm text-light-primary"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Search Bar Drawer */}
        {searchOpen && (
          <div className="border-t border-light-outline-variant bg-light-surface-container-low px-gutter-md md:px-gutter-xl py-4">
            <div className="max-w-[1280px] mx-auto flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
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
                    placeholder="Search 5 Mukhi, 8mm, Pukhraj, Shri Yantra, Bracelet, or SKU..."
                    className="w-full rounded-full border border-light-outline-variant bg-light-surface pl-10 pr-4 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate('shop');
                  }}
                  className="rounded-full bg-light-primary text-light-on-primary px-4 py-2 font-label text-label-sm whitespace-nowrap"
                >
                  All Filters
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="rounded-full border border-light-outline-variant px-4 py-2 font-label text-label-sm hover:bg-light-surface"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate('product', { productId: p.id });
                    }}
                    className="rounded-lg border border-light-outline-variant bg-light-surface p-3 text-left hover:border-light-primary transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface truncate">{p.name}</p>
                      <p className="font-label text-label-sm text-light-on-surface-variant truncate">{p.category}</p>
                    </div>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums shrink-0">
                      ₹{p.price.toLocaleString('en-IN')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mini-cart add confirmation banner */}
      {lastMiniCartToast && (
        <div
          role="status"
          className="bg-light-primary-container border-b border-light-primary/30 px-gutter-md py-2.5 text-light-on-primary-container"
        >
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <span className="font-body text-body-md font-medium">{lastMiniCartToast}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  dismissMiniCartToast();
                  navigate('cart');
                }}
                className="rounded-full bg-light-primary text-light-on-primary px-4 py-1 font-label text-label-sm whitespace-nowrap"
              >
                View Cart &amp; Checkout
              </button>
              <button
                type="button"
                onClick={dismissMiniCartToast}
                className="font-label text-label-sm hover:underline whitespace-nowrap"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col">{children}</div>

      {/* Persistent Floating WhatsApp Support Button & Automated Chatbot Drawer (R10) */}
      {whatsappConfig.enabled && (
        <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
          {waOpen && (
            <div
              role="dialog"
              aria-label="WhatsApp Support Assistant"
              className="w-80 sm:w-96 rounded-xl bg-light-surface border border-light-outline-variant shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="bg-light-primary text-light-on-primary px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-title text-title-md">Astro Logical™ WhatsApp Desk</p>
                  <p className="font-mono text-[11px] opacity-90">{whatsappConfig.supportHours}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setWaOpen(false)}
                  aria-label="Close WhatsApp Assistant"
                  className="w-8 h-8 rounded-full hover:bg-light-surface/20 flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-title-md">close</span>
                </button>
              </div>
              <div className="p-4 flex flex-col gap-3">
                <span className="font-label text-label-sm text-light-on-surface-variant">Select Enquiry Topic</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['Product Guidance', 'Order Status', 'Payment & Refunds', 'Consultation'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setWaTopic(t)}
                      className={`rounded-lg px-2.5 py-2 font-label text-[11px] text-left transition-colors ${
                        waTopic === t
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-primary-container'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="rounded-lg bg-light-surface-container-low p-3 font-body text-xs text-light-on-surface-variant">
                  {waPresetReplies[waTopic]}
                </div>
                <input
                  type="text"
                  value={waNote}
                  onChange={(e) => setWaNote(e.target.value)}
                  placeholder="Optional SKU, Order ID, or question..."
                  className="rounded-md border border-light-outline-variant px-3 py-2 font-body text-body-md focus:border-light-primary focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <a
                    href={waLinkHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-success text-light-on-primary py-2.5 font-label text-label-sm hover:opacity-95 whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      chat
                    </span>
                    Continue on WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setWaOpen(false);
                      navigate('contact');
                    }}
                    className="rounded-full border border-light-outline-variant px-3 py-2.5 font-label text-label-sm hover:bg-light-surface-container-low whitespace-nowrap"
                  >
                    Ticket
                  </button>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setWaOpen((v) => !v)}
            aria-label="WhatsApp Support"
            className="inline-flex items-center gap-2 rounded-full bg-success text-light-on-primary px-4 py-3 shadow-lg hover:opacity-95 transition-transform active:scale-95 font-label text-label-sm whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              chat
            </span>
            <span className="hidden sm:inline">WhatsApp Help</span>
          </button>
        </div>
      )}

      {!hideFooter && (
        <footer className="bg-light-surface-container-low border-t border-light-outline-variant mt-auto">
          <div className="max-w-[1280px] mx-auto px-gutter-md md:px-gutter-xl py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 border-b border-light-outline-variant">
            <div className="lg:col-span-4 flex flex-col gap-3">
              <span className="font-headline text-headline-md text-light-on-surface">Astro Logical™ Solutions</span>
              <p className="font-body text-body-md text-light-on-surface-variant">
                ASTROVIDYA — Authentic Rudraksh, untreated gemstones, Vastu geometry, and Vaidik Vidhya consultations from
                Muzaffarnagar, Uttar Pradesh.
              </p>
              <span className="font-mono text-xs text-light-on-surface-variant">
                Support: {whatsappConfig.supportHours}
              </span>
            </div>

            <div className="lg:col-span-3 grid grid-cols-2 gap-2 font-label text-label-sm text-light-on-surface-variant">
              <button type="button" onClick={() => navigate('shop')} className="text-left hover:text-light-primary">
                Shop All
              </button>
              <button type="button" onClick={() => navigate('navagraha')} className="text-left hover:text-light-primary">
                Navagraha Hub
              </button>
              <button type="button" onClick={() => navigate('solar-system')} className="text-left hover:text-light-primary">
                3D Solar System
              </button>
              <button type="button" onClick={() => navigate('astrology')} className="text-left hover:text-light-primary">
                Consultations
              </button>
              <button type="button" onClick={() => navigate('product-on-demand')} className="text-left hover:text-light-primary">
                Product on Demand
              </button>
              <button type="button" onClick={() => navigate('journal')} className="text-left hover:text-light-primary">
                Vedic Journal
              </button>
              <button type="button" onClick={() => navigate('about')} className="text-left hover:text-light-primary">
                About Us
              </button>
              <button type="button" onClick={() => navigate('faq')} className="text-left hover:text-light-primary">
                FAQ &amp; Help
              </button>
              <button type="button" onClick={() => navigate('orders')} className="text-left hover:text-light-primary">
                Track Order
              </button>
              <button type="button" onClick={() => navigate('admin-login')} className="text-left text-light-primary hover:underline">
                Admin Portal
              </button>
            </div>

            {/* R11 Newsletter Subscription in Footer */}
            <form onSubmit={handleFooterNewsletter} className="lg:col-span-5 flex flex-col gap-2.5">
              <span className="font-title text-title-md text-light-on-surface">Subscribe to Studio Updates</span>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={footerEmail}
                  onChange={(e) => setFooterEmail(e.target.value)}
                  placeholder="Enter your email address..."
                  required
                  className="flex-1 rounded-full border border-light-outline-variant bg-light-surface px-4 py-2 font-body text-body-md focus:border-light-primary focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-light-primary text-light-on-primary px-5 py-2 font-label text-label-sm hover:bg-light-secondary whitespace-nowrap"
                >
                  Subscribe
                </button>
              </div>
              <div className="flex flex-wrap gap-3 text-xs font-body text-light-on-surface-variant">
                {['New products', 'Offers', 'New collections', 'Astrology & numerology updates'].map((t) => (
                  <label key={t} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={footerTopics.includes(t)}
                      onChange={() => toggleTopic(t)}
                      className="rounded border-light-outline text-light-primary"
                    />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-body text-light-on-surface-variant">
                <input
                  type="checkbox"
                  checked={footerConsent}
                  onChange={(e) => setFooterConsent(e.target.checked)}
                  className="rounded border-light-outline text-light-primary"
                />
                <span>I agree to receive email updates (one-click unsubscribe in every email).</span>
              </label>
              {footerFeedback && (
                <p className={`font-mono text-xs ${footerFeedback.ok ? 'text-success' : 'text-error'}`}>{footerFeedback.msg}</p>
              )}
            </form>
          </div>

          <div className="max-w-[1280px] mx-auto px-gutter-md md:px-gutter-xl py-5 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="font-body text-xs text-light-on-surface-variant">
              © 2026 Astro Logical™ Solutions. Healthy · Vedic · Lifestyle.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 font-label text-label-sm text-light-on-surface-variant">
              <button type="button" onClick={() => navigate('legal', { legalDoc: 'privacy' })} className="hover:text-light-primary">
                Privacy Policy
              </button>
              <button type="button" onClick={() => navigate('legal', { legalDoc: 'terms' })} className="hover:text-light-primary">
                Terms &amp; Conditions
              </button>
              <button type="button" onClick={() => navigate('legal', { legalDoc: 'shipping' })} className="hover:text-light-primary">
                Shipping Policy
              </button>
              <button type="button" onClick={() => navigate('legal', { legalDoc: 'refund' })} className="hover:text-light-primary">
                Cancellation &amp; Refund
              </button>
              <button type="button" onClick={() => navigate('legal', { legalDoc: 'business-gst' })} className="hover:text-light-primary">
                Business &amp; GST Details
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};
