import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  INITIAL_ADDRESSES,
  INITIAL_ARTICLES,
  INITIAL_AUDIT_LOG,
  INITIAL_BOOKINGS,
  INITIAL_CART,
  INITIAL_CATEGORIES,
  INITIAL_CONSULTANTS,
  INITIAL_CONSULTATION_SERVICES,
  INITIAL_CONSULTATION_SLOTS,
  INITIAL_COUPONS,
  INITIAL_CUSTOMERS,
  INITIAL_FAQ_ITEMS,
  INITIAL_HERO_CONFIG,
  INITIAL_ORDERS,
  INITIAL_PAYMENT_LOG,
  INITIAL_POD_REQUESTS,
  INITIAL_PRODUCTS,
  INITIAL_PROFILE,
  INITIAL_REFUNDS,
  INITIAL_REVIEWS,
  INITIAL_SEO_CONFIGS,
  INITIAL_SETTINGS,
  INITIAL_SHIPPING_RULE,
  INITIAL_SUBSCRIBERS,
  INITIAL_WHATSAPP_CONFIG,
  INITIAL_WHY_CHOOSE_US,
} from '../data/seedData';
import {
  Address,
  AuditLogEntry,
  CartItem,
  CategoryConfig,
  ConsultantProfile,
  ConsultationBooking,
  ConsultationMode,
  ConsultationService,
  ConsultationServiceType,
  ConsultationSlot,
  CustomerRecord,
  FaqItem,
  HeroConfig,
  JournalArticle,
  LegalDocKey,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  PageRoute,
  PaymentLogEntry,
  PaymentMethod,
  PinServiceabilityResult,
  Product,
  ProductCategory,
  ProductOnDemandRequest,
  ProductVariant,
  PromoCoupon,
  PublishStatus,
  RefundRecord,
  ReturnReplacementRequest,
  ReviewModerationItem,
  SeoConfigEntry,
  ShippingRule,
  StockStatus,
  StudioSettings,
  SupportTicket,
  UserProfile,
  WhatsAppConfig,
  WhyChooseUsPoint,
} from '../types/store';
import {
  applySeoHead,
  buildBreadcrumbSchema,
  buildOrganizationSchema,
  buildProductSchema,
  trackAnalyticsEvent,
} from '../services/analytics';
import { calculateGstBreakdown, checkPinServiceability } from '../services/apiClient';
import {
  apiClient,
  transformProduct,
  transformOrder,
} from '../services/apiClient';

interface PersistedState {
  products: Product[];
  categories: CategoryConfig[];
  orders: Order[];
  paymentLog: PaymentLogEntry[];
  refunds: RefundRecord[];
  profile: UserProfile;
  addresses: Address[];
  cart: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  tickets: SupportTicket[];
  articles: JournalArticle[];
  customers: CustomerRecord[];
  reviews: ReviewModerationItem[];
  coupons: PromoCoupon[];
  consultations: ConsultationBooking[];
  consultationServices: ConsultationService[];
  consultants: ConsultantProfile[];
  consultationSlots: ConsultationSlot[];
  blockedDates: string[];
  podRequests: ProductOnDemandRequest[];
  heroConfig: HeroConfig;
  whyChooseUs: WhyChooseUsPoint[];
  whatsappConfig: WhatsAppConfig;
  subscribers: NewsletterSubscriber[];
  faqItems: FaqItem[];
  shippingRules: ShippingRule;
  seoConfigs: SeoConfigEntry[];
  settings: StudioSettings;
  auditLog: AuditLogEntry[];
  adminAuthenticated: boolean;
  adminRole: 'Owner' | 'Support Staff';
  bestSellerMode: 'auto' | 'manual';
  lastBackupAt: string;
}

const STORAGE_KEY = 'astro_logical_store_v2';

const DEFAULT_STATE: PersistedState = {
  products: INITIAL_PRODUCTS,
  categories: INITIAL_CATEGORIES,
  orders: INITIAL_ORDERS,
  paymentLog: INITIAL_PAYMENT_LOG,
  refunds: INITIAL_REFUNDS,
  profile: INITIAL_PROFILE,
  addresses: INITIAL_ADDRESSES,
  cart: INITIAL_CART,
  wishlist: ['prod-1mukhi', 'prod-pukhraj'],
  recentlyViewed: ['prod-5mukhi', 'prod-1mukhi'],
  tickets: [],
  articles: INITIAL_ARTICLES,
  customers: INITIAL_CUSTOMERS,
  reviews: INITIAL_REVIEWS,
  coupons: INITIAL_COUPONS,
  consultations: INITIAL_BOOKINGS,
  consultationServices: INITIAL_CONSULTATION_SERVICES,
  consultants: INITIAL_CONSULTANTS,
  consultationSlots: INITIAL_CONSULTATION_SLOTS,
  blockedDates: ['2026-12-25'],
  podRequests: INITIAL_POD_REQUESTS,
  heroConfig: INITIAL_HERO_CONFIG,
  whyChooseUs: INITIAL_WHY_CHOOSE_US,
  whatsappConfig: INITIAL_WHATSAPP_CONFIG,
  subscribers: INITIAL_SUBSCRIBERS,
  faqItems: INITIAL_FAQ_ITEMS,
  shippingRules: INITIAL_SHIPPING_RULE,
  seoConfigs: INITIAL_SEO_CONFIGS,
  settings: INITIAL_SETTINGS,
  auditLog: INITIAL_AUDIT_LOG,
  adminAuthenticated: false,
  adminRole: 'Owner',
  bestSellerMode: 'auto',
  lastBackupAt: '18 Dec 2026, 09:00 IST',
};

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return { ...DEFAULT_STATE, ...parsed };
  } catch {
    return DEFAULT_STATE;
  }
}

const VALID_ROUTES: PageRoute[] = [
  'home',
  'shop',
  'product',
  'cart',
  'wishlist',
  'orders',
  'profile',
  'contact',
  'faq',
  'navagraha',
  'solar-system',
  'numerology',
  'vastu',
  'astrology',
  'about',
  'product-on-demand',
  'legal',
  'journal',
  'article',
  'admin-login',
  'admin-dashboard',
  'admin-products',
  'admin-orders',
  'admin-customers',
  'admin-cms',
  'admin-settings',
];

function parseRouteFromHash(): PageRoute {
  if (typeof window === 'undefined') return 'home';
  const clean = window.location.hash.replace(/^#\/?/, '').split('?')[0] as PageRoute;
  return VALID_ROUTES.includes(clean) ? clean : 'home';
}

export interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddressText: string;
  billingAddressText: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  applyGoogleDiscount?: boolean;
  simulatePaymentFailure?: boolean;
  useBuyNowOnly?: boolean;
}

interface StoreContextValue extends PersistedState {
  route: PageRoute;
  selectedProductId: string;
  selectedCategoryFilter: 'All' | ProductCategory;
  selectedSubcategoryFilter: string;
  selectedFeaturedGroup: string;
  selectedArticleSlug: string;
  selectedConsultationService: ConsultationServiceType;
  selectedLegalDoc: LegalDocKey;
  searchQuery: string;
  buyNowItem: CartItem | null;
  lastMiniCartToast: string | null;
  isLoading: boolean;
  navigate: (
    route: PageRoute,
    opts?: {
      productId?: string;
      categoryFilter?: 'All' | ProductCategory;
      subcategoryFilter?: string;
      featuredGroup?: string;
      articleSlug?: string;
      searchQuery?: string;
      consultationService?: ConsultationServiceType;
      legalDoc?: LegalDocKey;
    }
  ) => void;
  setSearchQuery: (q: string) => void;
  setSelectedCategoryFilter: (cat: 'All' | ProductCategory) => void;
  setSelectedSubcategoryFilter: (sub: string) => void;
  setSelectedFeaturedGroup: (group: string) => void;
  setSelectedLegalDoc: (doc: LegalDocKey) => void;
  dismissMiniCartToast: () => void;
  addToCart: (
    productId: string,
    opts?: {
      variantId?: string;
      quantity?: number;
      energizeRequested?: boolean;
      customBraceletInches?: string;
    }
  ) => void;
  startBuyNow: (
    productId: string,
    opts?: {
      variantId?: string;
      quantity?: number;
      energizeRequested?: boolean;
      customBraceletInches?: string;
    }
  ) => void;
  clearBuyNow: () => void;
  updateCartQuantity: (lineId: string, delta: number) => void;
  setCartQuantityDirect: (lineId: string, qty: number) => void;
  removeFromCart: (lineId: string) => void;
  toggleWishlist: (productId: string) => void;
  verifyPinCode: (pincode: string, orderValue: number) => PinServiceabilityResult;
  placeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; order?: Order; error?: string; paymentFailedOrder?: Order }>;
  retryOrderPayment: (orderId: string, method: PaymentMethod) => Promise<Order | null>;
  cancelOrder: (orderId: string, reason?: string) => Promise<void>;
  requestReturnOrReplacement: (orderId: string, req: Omit<ReturnReplacementRequest, 'requestedAt' | 'adminStatus'>) => Promise<void>;
  signInWithGoogle: () => void;
  signInWithOtp: (phone: string, name?: string) => void;
  signOutCustomer: () => void;
  logoutAllDevices: () => void;
  updateProfile: (profile: UserProfile) => void;
  addAddress: (address: Omit<Address, 'id'>) => void;
  updateAddress: (address: Address) => void;
  deleteAddress: (id: string) => void;
  submitProductReview: (input: {
    productId: string;
    customerName: string;
    ratingValue: number;
    comment: string;
    photoNote?: string;
  }) => Promise<{ ok: boolean; verifiedPurchase: boolean }>;
  voteReviewHelpful: (reviewId: string) => void;
  submitSupportTicket: (ticket: Omit<SupportTicket, 'id' | 'createdAt' | 'status' | 'replies'>) => SupportTicket;
  subscribeNewsletter: (email: string, topics: string[]) => Promise<{ ok: boolean; message: string }>;
  unsubscribeNewsletter: (email: string) => void;
  bookConsultation: (input: Omit<ConsultationBooking, 'id' | 'createdAt' | 'status'>) => Promise<ConsultationBooking>;
  rescheduleConsultation: (bookingId: string, newDate: string, newSlotLabel: string) => Promise<void>;
  cancelConsultation: (bookingId: string) => Promise<void>;
  submitConsultationFeedback: (bookingId: string, rating: number, comment: string) => Promise<void>;
  submitPodRequest: (input: Omit<ProductOnDemandRequest, 'id' | 'createdAt' | 'status'>) => Promise<ProductOnDemandRequest>;
  loginAdmin: (role?: 'Owner' | 'Support Staff') => void;
  setAdminRole: (role: 'Owner' | 'Support Staff') => void;
  logoutAdmin: () => void;
  addProduct: (input: {
    name: string;
    sku: string;
    price: number;
    mrp?: number;
    category: ProductCategory;
    subcategory?: string;
    graha?: string;
    description?: string;
    certificateAvailable?: boolean;
    naturalStatus?: Product['authenticity']['naturalStatus'];
    variants?: ProductVariant[];
  }) => Promise<void>;
  updateProduct: (product: Product) => Promise<void>;
  duplicateProduct: (productId: string) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  adjustStock: (productId: string, delta: number, variantId?: string) => Promise<void>;
  toggleCategoryVisibility: (catId: ProductCategory) => Promise<void>;
  updateCategoryConfig: (cat: CategoryConfig) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus, awb?: string, notes?: string) => Promise<void>;
  bulkUpdateOrderStatus: (orderIds: string[], status: OrderStatus) => Promise<void>;
  processRefund: (orderId: string, amount: number, type: 'Full' | 'Partial') => Promise<void>;
  resolveReturnRequest: (orderId: string, decision: ReturnReplacementRequest['adminStatus']) => Promise<void>;
  moderateReview: (reviewId: string, decision: 'Approved' | 'Flagged', adminReply?: string, featuredOnHome?: boolean) => Promise<void>;
  toggleCoupon: (code: string) => Promise<void>;
  addCoupon: (coupon: Omit<PromoCoupon, 'redemptions'>) => Promise<void>;
  publishArticle: (input: { title: string; category: JournalArticle['category']; excerpt: string }) => Promise<void>;
  updateHeroConfig: (hero: HeroConfig) => Promise<void>;
  updateWhyChooseUs: (points: WhyChooseUsPoint[]) => Promise<void>;
  updateWhatsAppConfig: (cfg: WhatsAppConfig) => Promise<void>;
  updateFaqItems: (items: FaqItem[]) => Promise<void>;
  updateShippingRules: (rules: ShippingRule) => Promise<void>;
  updateSeoConfig: (entry: SeoConfigEntry) => Promise<void>;
  updateConsultationService: (svc: ConsultationService) => Promise<void>;
  toggleBlockedDate: (date: string) => Promise<void>;
  updateConsultationStatus: (bookingId: string, status: ConsultationBooking['status']) => Promise<void>;
  quotePodRequest: (id: string, quotedPrice: number, estimatedTimeline: string, status: ProductOnDemandRequest['status'], adminNotes?: string) => Promise<void>;
  replySupportTicket: (ticketId: string, message: string) => Promise<void>;
  setBestSellerMode: (mode: 'auto' | 'manual') => Promise<void>;
  updateSettings: (settings: StudioSettings) => Promise<void>;
  exportBackupJson: () => string;
  restoreBackupJson: (raw: string) => boolean;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [route, setRoute] = useState<PageRoute>(parseRouteFromHash);
  const [selectedProductId, setSelectedProductId] = useState<string>('prod-5mukhi');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'All' | ProductCategory>('All');
  const [selectedSubcategoryFilter, setSelectedSubcategoryFilter] = useState<string>('');
  const [selectedFeaturedGroup, setSelectedFeaturedGroup] = useState<string>('');
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string>('identify-original-1-mukhi-rudraksha');
  const [selectedConsultationService, setSelectedConsultationService] = useState<ConsultationServiceType>('Astrology');
  const [selectedLegalDoc, setSelectedLegalDoc] = useState<LegalDocKey>('privacy');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [buyNowItem, setBuyNowItem] = useState<CartItem | null>(null);
  const [lastMiniCartToast, setLastMiniCartToast] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRouteFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Fetch initial data from backend API
  useEffect(() => {
    let mounted = true;
    async function fetchInitialData() {
      setIsLoading(true);
      try {
        const [products, categories, orders, profile, consultationServices, consultants, consultationSlots, coupons, reviews, articles, customers, auditLog, settings, heroConfig, whyChooseUs, whatsappConfig, faqItems, shippingRules, seoConfigs, podRequests, subscribers] = await Promise.allSettled([
          apiClient.fetchProducts(),
          apiClient.fetchCategories(),
          apiClient.fetchOrders(),
          apiClient.fetchProfile(),
          apiClient.fetchConsultationServices?.() ?? Promise.resolve(INITIAL_CONSULTATION_SERVICES),
          apiClient.fetchConsultants?.() ?? Promise.resolve(INITIAL_CONSULTANTS),
          apiClient.fetchConsultationSlots?.() ?? Promise.resolve(INITIAL_CONSULTATION_SLOTS),
          apiClient.fetchCoupons?.() ?? Promise.resolve(INITIAL_COUPONS),
          apiClient.fetchReviews?.() ?? Promise.resolve(INITIAL_REVIEWS),
          apiClient.fetchArticles?.() ?? Promise.resolve(INITIAL_ARTICLES),
          apiClient.fetchCustomers?.() ?? Promise.resolve(INITIAL_CUSTOMERS),
          apiClient.fetchAuditLog?.() ?? Promise.resolve(INITIAL_AUDIT_LOG),
          apiClient.fetchSettings?.() ?? Promise.resolve(INITIAL_SETTINGS),
          apiClient.fetchHeroConfig?.() ?? Promise.resolve(INITIAL_HERO_CONFIG),
          apiClient.fetchWhyChooseUs?.() ?? Promise.resolve(INITIAL_WHY_CHOOSE_US),
          apiClient.fetchWhatsAppConfig?.() ?? Promise.resolve(INITIAL_WHATSAPP_CONFIG),
          apiClient.fetchFaqItems?.() ?? Promise.resolve(INITIAL_FAQ_ITEMS),
          apiClient.fetchShippingRules?.() ?? Promise.resolve(INITIAL_SHIPPING_RULE),
          apiClient.fetchSeoConfigs?.() ?? Promise.resolve(INITIAL_SEO_CONFIGS),
          apiClient.fetchPodRequests?.() ?? Promise.resolve(INITIAL_POD_REQUESTS),
          apiClient.fetchSubscribers?.() ?? Promise.resolve(INITIAL_SUBSCRIBERS),
        ]);

        if (!mounted) return;

        const newState: Partial<PersistedState> = {};
        if (products.status === 'fulfilled' && products.value.length > 0) newState.products = products.value;
        if (categories.status === 'fulfilled' && categories.value.length > 0) newState.categories = categories.value as CategoryConfig[];
        if (orders.status === 'fulfilled' && orders.value.length > 0) newState.orders = orders.value;
        if (profile.status === 'fulfilled' && profile.value) newState.profile = profile.value as UserProfile;
        if (consultationServices.status === 'fulfilled') newState.consultationServices = consultationServices.value as ConsultationService[];
        if (consultants.status === 'fulfilled') newState.consultants = consultants.value as ConsultantProfile[];
        if (consultationSlots.status === 'fulfilled') newState.consultationSlots = consultationSlots.value as ConsultationSlot[];
        if (coupons.status === 'fulfilled') newState.coupons = coupons.value as PromoCoupon[];
        if (reviews.status === 'fulfilled') newState.reviews = reviews.value as ReviewModerationItem[];
        if (articles.status === 'fulfilled') newState.articles = articles.value as JournalArticle[];
        if (customers.status === 'fulfilled') newState.customers = customers.value as CustomerRecord[];
        if (auditLog.status === 'fulfilled') newState.auditLog = auditLog.value as AuditLogEntry[];
        if (settings.status === 'fulfilled') newState.settings = settings.value as StudioSettings;
        if (heroConfig.status === 'fulfilled') newState.heroConfig = heroConfig.value as HeroConfig;
        if (whyChooseUs.status === 'fulfilled') newState.whyChooseUs = whyChooseUs.value as WhyChooseUsPoint[];
        if (whatsappConfig.status === 'fulfilled') newState.whatsappConfig = whatsappConfig.value as WhatsAppConfig;
        if (faqItems.status === 'fulfilled') newState.faqItems = faqItems.value as FaqItem[];
        if (shippingRules.status === 'fulfilled') newState.shippingRules = shippingRules.value as ShippingRule;
        if (seoConfigs.status === 'fulfilled') newState.seoConfigs = seoConfigs.value as SeoConfigEntry[];
        if (podRequests.status === 'fulfilled') newState.podRequests = podRequests.value as ProductOnDemandRequest[];
        if (subscribers.status === 'fulfilled') newState.subscribers = subscribers.value as NewsletterSubscriber[];

        setState((prev) => ({ ...prev, ...newState }));
      } catch (error) {
        console.warn('Failed to fetch initial data from API, using localStorage/seed data:', error);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    fetchInitialData();
    return () => { mounted = false; };
  }, []);

  // Update SEO Head & JSON-LD Schema whenever route or selected product changes
  useEffect(() => {
    const seoMatch = state.seoConfigs.find((s) => s.route === route);
    const activeProd = state.products.find((p) => p.id === selectedProductId);
    const schemas: Record<string, unknown>[] = [
      buildOrganizationSchema(state.settings.supportEmail, state.settings.dispatchAddress),
      buildBreadcrumbSchema(route, route.replace(/-/g, ' ').toUpperCase()),
    ];

    if (route === 'product' && activeProd) {
      const prodRevs = state.reviews.filter((r) => r.productId === activeProd.id && r.status === 'Approved');
      const avg = prodRevs.length ? prodRevs.reduce((s, r) => s + r.ratingValue, 0) / prodRevs.length : null;
      schemas.push(buildProductSchema(activeProd, avg, prodRevs.length));
      applySeoHead(
        {
          title: `${activeProd.name} (${activeProd.sku}) | Astro Logical™`,
          description: activeProd.description,
          canonicalPath: `product/${activeProd.id}`,
        },
        schemas
      );
    } else {
      applySeoHead(
        {
          title: seoMatch?.metaTitle ?? 'Astro Logical™ Solutions · Lab-Tested Vedic Artifacts & Vaidik Vidhya',
          description:
            seoMatch?.metaDescription ??
            'Shop Nepal Rudraksh, untreated gemstones, crystal bracelets, Pooja Essentials & book Vaidik Vidhya consultations.',
          canonicalPath: seoMatch?.canonicalSlug ?? route,
        },
        schemas
      );
    }
    trackAnalyticsEvent('page_view', { page_path: route });
  }, [route, selectedProductId, state.products, state.reviews, state.seoConfigs, state.settings.dispatchAddress, state.settings.supportEmail]);

  const appendAudit = (prev: PersistedState, actor: string, action: string): AuditLogEntry[] => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return [{ id: `aud-${Date.now()}`, timestamp: `${hh}:${mm} IST · ${actor}`, action }, ...prev.auditLog].slice(0, 25);
  };

  const navigate: StoreContextValue['navigate'] = (nextRoute, opts) => {
    if (opts?.productId) {
      setSelectedProductId(opts.productId);
      setState((prev) => ({
        ...prev,
        recentlyViewed: [opts.productId!, ...prev.recentlyViewed.filter((id) => id !== opts.productId)].slice(0, 6),
      }));
    }
    if (opts?.categoryFilter !== undefined) setSelectedCategoryFilter(opts.categoryFilter);
    if (opts?.subcategoryFilter !== undefined) setSelectedSubcategoryFilter(opts.subcategoryFilter);
    if (opts?.featuredGroup !== undefined) setSelectedFeaturedGroup(opts.featuredGroup);
    if (opts?.articleSlug) setSelectedArticleSlug(opts.articleSlug);
    if (opts?.consultationService) setSelectedConsultationService(opts.consultationService);
    if (opts?.legalDoc) setSelectedLegalDoc(opts.legalDoc);
    if (opts?.searchQuery !== undefined) setSearchQuery(opts.searchQuery);
    setRoute(nextRoute);
    if (typeof window !== 'undefined' && window.location.hash !== `#/${nextRoute}`) {
      window.location.hash = `#/${nextRoute}`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildCartItem = useCallback((
    productId: string,
    opts?: { variantId?: string; quantity?: number; energizeRequested?: boolean; customBraceletInches?: string }
  ): CartItem | null => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod || prod.stockStatus === 'out_of_stock') return null;

    const variant =
      (opts?.variantId ? prod.variants.find((v) => v.id === opts.variantId) : undefined) ??
      prod.variants.find((v) => v.available && v.stock > 0) ??
      prod.variants[0];

    const availableStock = variant ? variant.stock : prod.stock;
    if (availableStock <= 0 || (variant && !variant.available)) return null;

    const qty = Math.min(Math.max(prod.minQty || 1, opts?.quantity ?? 1), Math.min(prod.maxQty || 10, availableStock));
    const customInches = variant?.braceletSize === 'Custom' ? opts?.customBraceletInches?.trim() || '7.2 in' : undefined;
    const customCharge = variant?.braceletSize === 'Custom' ? variant.customSizeCharge ?? 200 : 0;
    const unitPrice = variant ? variant.price : prod.price;
    const unitMrp = variant ? variant.mrp : prod.mrp;
    const sku = variant ? variant.sku : prod.sku;
    const variantLabel = variant
      ? customInches
        ? `${variant.label} (${customInches})`
        : variant.label
      : prod.subtitle;
    const lineId = `${prod.id}::${variant?.id ?? 'base'}${customInches ? `::${customInches}` : ''}`;

    return {
      lineId,
      productId: prod.id,
      variantId: variant?.id,
      sku,
      variantLabel,
      mukhi: variant?.mukhi,
      beadSizeMm: variant?.beadSizeMm,
      braceletSize: variant?.braceletSize,
      customBraceletInches: customInches,
      customSizeCharge: customCharge,
      quantity: qty,
      unitPrice,
      unitMrp,
      energizeRequested: opts?.energizeRequested ?? true,
      imageKey: variant?.imageKey ?? prod.imageKey,
    };
  }, [state.products]);

  const addToCart: StoreContextValue['addToCart'] = (productId, opts) => {
    const newItem = buildCartItem(productId, opts);
    if (!newItem) return;
    setBuyNowItem(null);
    setState((prev) => {
      const existing = prev.cart.find((c) => c.lineId === newItem.lineId);
      const nextCart = existing
        ? prev.cart.map((c) => (c.lineId === newItem.lineId ? { ...c, quantity: c.quantity + newItem.quantity } : c))
        : [...prev.cart, newItem];
      return { ...prev, cart: nextCart };
    });
    const prod = state.products.find((p) => p.id === productId);
    trackAnalyticsEvent('add_to_cart', { item_id: newItem.sku, item_name: prod?.name, value: newItem.unitPrice * newItem.quantity });
    setLastMiniCartToast(`${prod?.name ?? 'Item'} (${newItem.variantLabel}) added · SKU ${newItem.sku}`);
  };

  const startBuyNow: StoreContextValue['startBuyNow'] = (productId, opts) => {
    const item = buildCartItem(productId, opts);
    if (!item) return;
    setBuyNowItem(item);
    trackAnalyticsEvent('begin_checkout', { mode: 'buy_now', sku: item.sku, value: item.unitPrice * item.quantity });
    navigate('cart');
  };

  const clearBuyNow = () => setBuyNowItem(null);

  const updateCartQuantity = (lineId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((c) => {
          if (c.lineId !== lineId) return c;
          const prod = prev.products.find((p) => p.id === c.productId);
          const variant = prod?.variants.find((v) => v.id === c.variantId);
          const maxAllowed = Math.min(prod?.maxQty ?? 10, variant?.stock ?? prod?.stock ?? 10);
          return { ...c, quantity: Math.min(maxAllowed, Math.max(0, c.quantity + delta)) };
        })
        .filter((c) => c.quantity > 0),
    }));
  };

  const setCartQuantityDirect = (lineId: string, qty: number) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((c) => {
        if (c.lineId !== lineId) return c;
        const prod = prev.products.find((p) => p.id === c.productId);
        const variant = prod?.variants.find((v) => v.id === c.variantId);
        const maxAllowed = Math.min(prod?.maxQty ?? 10, variant?.stock ?? prod?.stock ?? 10);
        const clamped = Math.max(1, Math.min(maxAllowed, qty));
        return { ...c, quantity: clamped };
      }),
    }));
  };

  const removeFromCart = (lineId: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((c) => c.lineId !== lineId),
    }));
  };

  const toggleWishlist = (productId: string) => {
    setState((prev) => ({
      ...prev,
      wishlist: prev.wishlist.includes(productId)
        ? prev.wishlist.filter((id) => id !== productId)
        : [...prev.wishlist, productId],
    }));
  };

  const verifyPinCode = (pincode: string, orderValue: number) =>
    checkPinServiceability(pincode, orderValue, state.shippingRules);

  const placeOrder: StoreContextValue['placeOrder'] = async (input) => {
    const activeLines = input.useBuyNowOnly && buyNowItem ? [buyNowItem] : state.cart;
    if (activeLines.length === 0) return { ok: false, error: 'Your bag is empty.' };

    // Stock & price revalidation before creating order
    for (const line of activeLines) {
      const prod = state.products.find((p) => p.id === line.productId);
      if (!prod) return { ok: false, error: 'Product no longer exists in catalogue.' };
      const variant = prod.variants.find((v) => v.id === line.variantId);
      const stockAvail = variant ? variant.stock : prod.stock;
      if (stockAvail < line.quantity) {
        return { ok: false, error: `Insufficient stock for ${prod.name} (${line.variantLabel}). Only ${stockAvail} left.` };
      }
    }

    const pinResult = checkPinServiceability(
      input.pincode,
      activeLines.reduce((s, c) => s + c.unitPrice * c.quantity, 0),
      state.shippingRules
    );
    if (!pinResult.serviceable) {
      return { ok: false, error: pinResult.message };
    }
    if (input.paymentMethod === 'COD' && !pinResult.codAvailable) {
      return { ok: false, error: `Cash on Delivery is unavailable for PIN ${input.pincode} or orders above ${state.shippingRules.codMaxOrderValue}.` };
    }

    const subtotal = activeLines.reduce((s, line) => s + line.unitPrice * line.quantity, 0);
    const matchedCoupon = input.couponCode
      ? state.coupons.find(
          (c) =>
            c.active &&
            c.code.toUpperCase() === input.couponCode!.trim().toUpperCase() &&
            subtotal >= c.minOrderValue &&
            c.redemptions < c.usageLimit
        )
      : undefined;

    let couponDiscount = 0;
    let freeShippingFromCoupon = false;
    if (matchedCoupon) {
      if (matchedCoupon.type === 'free_shipping') {
        freeShippingFromCoupon = true;
      } else if (matchedCoupon.type === 'fixed') {
        couponDiscount = matchedCoupon.fixedAmount ?? 0;
      } else {
        couponDiscount = Math.round((subtotal * matchedCoupon.discountPercent) / 100);
      }
    }

    const firstSignInDiscount =
      input.applyGoogleDiscount && state.profile.authProvider === 'Google OAuth' && state.profile.googleFirstDiscountEligible
        ? Math.round((subtotal - couponDiscount) * 0.05)
        : 0;

    const shippingFee = freeShippingFromCoupon ? 0 : pinResult.shippingFee;
    const codFee = input.paymentMethod === 'COD' ? pinResult.codFee : 0;
    const finalAmount = Math.max(0, subtotal - couponDiscount - firstSignInDiscount + shippingFee + codFee);
    const gst = calculateGstBreakdown(finalAmount, input.stateCode || pinResult.stateCode, state.settings.defaultGstPercent);

    const orderNum = 8943 + state.orders.length;
    const firstLine = activeLines[0];
    const firstProd = state.products.find((p) => p.id === firstLine.productId)!;
    const totalQty = activeLines.reduce((s, c) => s + c.quantity, 0);
    const customNotes = activeLines
      .filter((l) => l.customBraceletInches || l.energizeRequested)
      .map((l) => `${l.sku}: ${l.customBraceletInches ? `Custom Wrist ${l.customBraceletInches}` : ''} ${l.energizeRequested ? 'Prana Pratishtha' : ''}`)
      .join(' | ');

    const isFailed = Boolean(input.simulatePaymentFailure && input.paymentMethod !== 'COD');
    const txnId = `PAY_RZP_${Date.now().toString().slice(-6)}`;
    const todayLabel = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    const newOrder: Order = {
      id: `#ALS-${orderNum}`,
      placedDate: todayLabel,
      customerName: input.customerName.trim(),
      customerPhone: input.customerPhone.trim(),
      customerEmail: input.customerEmail.trim(),
      destination: `${input.city || pinResult.city}, ${input.stateCode || pinResult.stateCode}`,
      pincode: pinResult.pincode,
      shippingAddressText: input.shippingAddressText,
      billingAddressText: input.billingAddressText,
      productId: firstProd.id,
      productName:
        activeLines.length > 1
          ? `${firstProd.name} (${firstLine.variantLabel}) +${activeLines.length - 1} more`
          : `${firstProd.name} (${firstLine.variantLabel})`,
      subtitle: `SKU ${firstLine.sku} · Qty: ${totalQty}${firstProd.certificateAvailable ? ` · Lab Cert #${firstProd.certNumber}` : ''}`,
      items: activeLines.map((l) => {
        const p = state.products.find((x) => x.id === l.productId)!;
        return {
          productId: p.id,
          sku: l.sku,
          name: p.name,
          variantLabel: l.variantLabel,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          unitMrp: l.unitMrp,
          customNotes: l.customBraceletInches ? `Custom Wrist: ${l.customBraceletInches}` : undefined,
          imageKey: l.imageKey,
        };
      }),
      quantity: totalQty,
      labCert: firstProd.certificateAvailable ? firstProd.certNumber : 'Standard QC',
      courierName: pinResult.courierName,
      awb: isFailed ? 'Payment Pending' : 'Assigned at Packing',
      subtotal,
      couponCode: matchedCoupon?.code,
      couponDiscount,
      firstSignInDiscount,
      shippingFee,
      codFee,
      gstAmount: gst.totalTax,
      cgstAmount: gst.cgst,
      sgstAmount: gst.sgst,
      igstAmount: gst.igst,
      amount: finalAmount,
      paymentMethod: input.paymentMethod,
      paymentStatus: isFailed ? 'Failed' : input.paymentMethod === 'COD' ? 'Pending COD' : 'Paid',
      transactionId: txnId,
      status: isFailed ? 'Order Placed' : 'Order Confirmed',
      fulfillmentNotes: customNotes || undefined,
      timeline: [
        { stage: 'Order Placed', time: 'Just now', done: true },
        { stage: 'Order Confirmed', time: isFailed ? 'Awaiting retry' : 'Verified', done: !isFailed },
        { stage: 'Processing', time: 'Queued', done: false },
        { stage: 'Packed', time: 'Pending', done: false },
        { stage: 'Shipped', time: 'Pending', done: false },
        { stage: 'Out for Delivery', time: 'Pending', done: false },
        { stage: 'Delivered', time: 'Pending', done: false },
      ],
      imageKey: firstLine.imageKey,
    };

    const paymentEntry: PaymentLogEntry = {
      id: `txn-${Date.now()}`,
      orderId: newOrder.id,
      customerName: newOrder.customerName,
      method: newOrder.paymentMethod,
      amount: newOrder.amount,
      status: isFailed ? 'Failed' : newOrder.paymentMethod === 'COD' ? 'COD Pending' : 'Captured',
      gatewayRef: txnId,
      timestamp: 'Just now',
    };

    // Try to create order on backend
    let backendOrder: Order | null = null;
    try {
      const apiResult = await apiClient.createOrder({
        customerName: newOrder.customerName,
        customerPhone: newOrder.customerPhone,
        customerEmail: newOrder.customerEmail,
        shippingAddress: newOrder.shippingAddressText,
        billingAddress: newOrder.billingAddressText,
        items: newOrder.items.map(i => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
          price: i.unitPrice,
        })),
        paymentMethod: newOrder.paymentMethod,
        pincode: newOrder.pincode,
        couponCode: newOrder.couponCode,
      });
      if (apiResult) backendOrder = apiResult;
    } catch (error) {
      console.warn('Failed to create order on backend:', error);
    }

    setState((prev) => {
      const nextProducts = isFailed
        ? prev.products
        : prev.products.map((p) => {
            const matchingLines = activeLines.filter((l) => l.productId === p.id);
            if (matchingLines.length === 0) return p;
            const totalDeduct = matchingLines.reduce((s, l) => s + l.quantity, 0);
            const nextVariants = p.variants.map((v) => {
              const vl = matchingLines.find((l) => l.variantId === v.id);
              if (!vl) return v;
              const nextVStock = Math.max(0, v.stock - vl.quantity);
              return { ...v, stock: nextVStock, available: nextVStock > 0 };
            });
            const nextStock = Math.max(0, p.stock - totalDeduct);
            return {
              ...p,
              stock: nextStock,
              stockStatus: nextStock === 0 ? 'out_of_stock' : nextStock <= 4 ? 'limited_stock' : p.stockStatus,
              variants: nextVariants,
            };
          });

      return {
        ...prev,
        products: nextProducts,
        orders: [backendOrder || newOrder, ...prev.orders],
        paymentLog: [paymentEntry, ...prev.paymentLog],
        cart: isFailed || input.useBuyNowOnly ? prev.cart : [],
        profile:
          firstSignInDiscount > 0 ? { ...prev.profile, googleFirstDiscountEligible: false } : prev.profile,
        coupons: matchedCoupon && !isFailed
          ? prev.coupons.map((c) => (c.code === matchedCoupon.code ? { ...c, redemptions: c.redemptions + 1 } : c))
          : prev.coupons,
        auditLog: appendAudit(
          prev,
          isFailed ? 'Payment Gateway' : 'Storefront',
          isFailed ? `Payment failed on ${newOrder.id} (held for retry)` : `Order ${newOrder.id} confirmed (${newOrder.paymentMethod})`
        ),
      };
    });

    if (isFailed) {
      return {
        ok: false,
        paymentFailedOrder: newOrder,
        error: 'Gateway payment could not be captured. Your order is held securely — retry payment without re-entering your bag.',
      };
    }

    if (input.useBuyNowOnly) setBuyNowItem(null);
    trackAnalyticsEvent('purchase', { transaction_id: newOrder.id, value: newOrder.amount, currency: 'INR' });
    return { ok: true, order: newOrder };
  };

  const retryOrderPayment = async (orderId: string, method: PaymentMethod): Promise<Order | null> => {
    let updated: Order | null = null;
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      updated = {
        ...target,
        paymentMethod: method,
        paymentStatus: method === 'COD' ? 'Pending COD' : 'Paid',
        status: 'Order Confirmed',
        awb: 'Assigned at Packing',
        timeline: target.timeline.map((t) => (t.stage === 'Order Confirmed' ? { ...t, time: 'Retry Succeeded', done: true } : t)),
      };
      return {
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? updated! : o)),
        cart: [],
        paymentLog: [
          {
            id: `txn-${Date.now()}`,
            orderId,
            customerName: target.customerName,
            method,
            amount: target.amount,
            status: method === 'COD' ? 'COD Pending' : 'Captured',
            gatewayRef: `PAY_RETRY_${Date.now().toString().slice(-5)}`,
            timestamp: 'Just now',
          },
          ...prev.paymentLog,
        ],
        auditLog: appendAudit(prev, 'Payment Retry', `Retry payment captured for ${orderId} via ${method}`),
      };
    });
    return updated;
  };

  const cancelOrder = async (orderId: string, reason = 'Customer requested cancellation before dispatch') => {
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target || target.status === 'Cancelled') return prev;
      const restoredProducts = prev.products.map((p) => {
        const lines = target.items.filter((i) => i.productId === p.id);
        if (lines.length === 0) return p;
        const addBack = lines.reduce((s, i) => s + i.quantity, 0);
        return {
          ...p,
          stock: p.stock + addBack,
          stockStatus: 'in_stock' as StockStatus,
        };
      });
      const newRefund: RefundRecord = {
        id: `#RET-${3042 + prev.refunds.length}`,
        orderId,
        item: `${target.productName} · ₹${target.amount.toLocaleString('en-IN')}`,
        amount: target.amount,
        type: 'Full',
        status: target.paymentMethod === 'COD' ? 'COD Cancelled · No Charge' : 'Refund Initiated to Original Method',
        expectedTimeline: '3–5 business days',
      };
      return {
        ...prev,
        products: restoredProducts,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'Cancelled',
                paymentStatus: o.paymentStatus === 'Paid' ? 'Refunded' : o.paymentStatus,
                returnRequest: {
                  type: 'Cancellation',
                  reason,
                  requestedAt: 'Just now',
                  adminStatus: 'Approved · Refunded',
                },
              }
            : o
        ),
        refunds: [newRefund, ...prev.refunds],
        auditLog: appendAudit(prev, 'Customer', `Cancellation & stock restoration processed for ${orderId}`),
      };
    });
  };

  const requestReturnOrReplacement: StoreContextValue['requestReturnOrReplacement'] = async (orderId, req) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: 'Return Requested',
              returnRequest: { ...req, requestedAt: 'Just now', adminStatus: 'Pending Review' },
            }
          : o
      ),
      auditLog: appendAudit(prev, 'Customer', `${req.type} request submitted for ${orderId}`),
    }));
  };

  const signInWithGoogle = () => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        isSignedIn: true,
        authProvider: 'Google OAuth',
        sessions: [
          { id: `sess-${Date.now()}`, device: 'Google OAuth · Web Browser', location: 'India', lastActive: 'Just now', current: true },
          ...prev.profile.sessions.map((s) => ({ ...s, current: false })),
        ],
      },
    }));
  };

  const signInWithOtp = (phone: string, name?: string) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        fullName: name?.trim() || prev.profile.fullName,
        phone: phone.trim() || prev.profile.phone,
        isSignedIn: true,
        authProvider: 'Mobile OTP',
        sessions: [
          { id: `sess-${Date.now()}`, device: 'Mobile OTP Verified · Browser', location: 'India', lastActive: 'Just now', current: true },
          ...prev.profile.sessions.map((s) => ({ ...s, current: false })),
        ],
      },
    }));
  };

  const signOutCustomer = () => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, isSignedIn: false, authProvider: 'Guest' },
    }));
  };

  const logoutAllDevices = () => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        isSignedIn: false,
        authProvider: 'Guest',
        sessions: prev.profile.sessions.slice(0, 1).map((s) => ({ ...s, lastActive: 'Signed out all devices' })),
      },
    }));
  };

  const updateProfile = (profile: UserProfile) => {
    setState((prev) => ({ ...prev, profile }));
  };

  const addAddress = (address: Omit<Address, 'id'>) => {
    setState((prev) => {
      const id = `addr-${Date.now()}`;
      const base = address.isDefault ? prev.addresses.map((a) => ({ ...a, isDefault: false })) : prev.addresses;
      return { ...prev, addresses: [...base, { ...address, id }] };
    });
  };

  const updateAddress = (address: Address) => {
    setState((prev) => ({
      ...prev,
      addresses: prev.addresses.map((a) => {
        if (a.id === address.id) return address;
        return address.isDefault ? { ...a, isDefault: false } : a;
      }),
    }));
  };

  const deleteAddress = (id: string) => {
    setState((prev) => ({
      ...prev,
      addresses: prev.addresses.filter((a) => a.id !== id),
    }));
  };

  const submitProductReview: StoreContextValue['submitProductReview'] = async (input) => {
    const hasCompletedOrder = state.orders.some(
      (o) =>
        o.status !== 'Cancelled' &&
        (o.productId === input.productId || o.items.some((i) => i.productId === input.productId)) &&
        o.customerName.toLowerCase() === input.customerName.trim().toLowerCase()
    );
    const created: ReviewModerationItem = {
      id: `rev-${Date.now()}`,
      productId: input.productId,
      customerName: input.customerName.trim(),
      ratingValue: input.ratingValue,
      rating: `${input.ratingValue.toFixed(1)} ★`,
      comment: input.comment.trim(),
      photoNote: input.photoNote?.trim() || undefined,
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      verifiedPurchase: hasCompletedOrder,
      helpfulCount: 0,
      status: 'Approved',
    };
    setState((prev) => ({
      ...prev,
      reviews: [created, ...prev.reviews],
      auditLog: appendAudit(prev, 'Storefront', `New review submitted by ${created.customerName} (${hasCompletedOrder ? 'Verified' : 'Unverified'})`),
    }));
    return { ok: true, verifiedPurchase: hasCompletedOrder };
  };

  const voteReviewHelpful = (reviewId: string) => {
    setState((prev) => ({
      ...prev,
      reviews: prev.reviews.map((r) => (r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r)),
    }));
  };

  const submitSupportTicket: StoreContextValue['submitSupportTicket'] = (ticket) => {
    const created: SupportTicket = {
      ...ticket,
      id: `#SUP-${4092 + state.tickets.length}`,
      createdAt: 'Just now',
      status: 'Received',
      replies: [],
    };
    setState((prev) => ({
      ...prev,
      tickets: [created, ...prev.tickets],
      auditLog: appendAudit(prev, 'Support', `Ticket ${created.id} submitted by ${created.name}`),
    }));
    return created;
  };

  const subscribeNewsletter: StoreContextValue['subscribeNewsletter'] = async (email, topics) => {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return { ok: false, message: 'Please enter a valid email address.' };
    }
    if (state.subscribers.some((s) => s.email.toLowerCase() === clean && s.status === 'Active')) {
      return { ok: false, message: 'This email is already subscribed to Astro Logical™ updates.' };
    }
    const entry: NewsletterSubscriber = {
      email: clean,
      topics: topics.length > 0 ? topics : ['New products', 'Offers'],
      consentAccepted: true,
      subscribedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      status: 'Active',
    };
    // Try to subscribe on backend
    try {
      await apiClient.subscribeNewsletter(entry);
    } catch (error) {
      console.warn('Failed to subscribe on backend:', error);
    }
    setState((prev) => ({
      ...prev,
      subscribers: [entry, ...prev.subscribers.filter((s) => s.email.toLowerCase() !== clean)],
    }));
    trackAnalyticsEvent('newsletter_subscribe', { topics: entry.topics });
    return { ok: true, message: 'Subscribed! Every email includes a one-click unsubscribe preference.' };
  };

  const unsubscribeNewsletter = (email: string) => {
    setState((prev) => ({
      ...prev,
      subscribers: prev.subscribers.map((s) => (s.email.toLowerCase() === email.toLowerCase() ? { ...s, status: 'Unsubscribed' } : s)),
    }));
  };

  const bookConsultation: StoreContextValue['bookConsultation'] = async (input) => {
    const created: ConsultationBooking = {
      ...input,
      id: `#CON-${2042 + state.consultations.length}`,
      status: input.isCustomRequest || input.paymentMode === 'Enquiry Only' ? 'Pending Admin Review' : 'Confirmed',
      createdAt: 'Just now',
    };
    // Try to book on backend
    try {
      await apiClient.createConsultation(created);
    } catch (error) {
      console.warn('Failed to book consultation on backend:', error);
    }
    setState((prev) => ({
      ...prev,
      consultations: [created, ...prev.consultations],
      consultationSlots: prev.consultationSlots.map((sl) =>
        sl.timeLabel === input.slotLabel ? { ...sl, bookedCount: Math.min(sl.maxCapacity, sl.bookedCount + 1) } : sl
      ),
      auditLog: appendAudit(prev, 'Vaidik Vidhya', `Consultation ${created.id} (${created.service}) booked by ${created.customerName}`),
    }));
    trackAnalyticsEvent('book_consultation', { service: created.service, fee: created.fee });
    return created;
  };

  const rescheduleConsultation = async (bookingId: string, newDate: string, newSlotLabel: string) => {
    setState((prev) => ({
      ...prev,
      consultations: prev.consultations.map((b) =>
        b.id === bookingId ? { ...b, date: newDate, slotLabel: newSlotLabel, status: 'Rescheduled' } : b
      ),
      auditLog: appendAudit(prev, 'Customer', `Rescheduled consultation ${bookingId} to ${newDate} · ${newSlotLabel}`),
    }));
  };

  const cancelConsultation = async (bookingId: string) => {
    setState((prev) => ({
      ...prev,
      consultations: prev.consultations.map((b) => (b.id === bookingId ? { ...b, status: 'Cancelled' } : b)),
      auditLog: appendAudit(prev, 'Customer', `Cancelled consultation ${bookingId}`),
    }));
  };

  const submitConsultationFeedback = async (bookingId: string, rating: number, comment: string) => {
    setState((prev) => ({
      ...prev,
      consultations: prev.consultations.map((b) =>
        b.id === bookingId ? { ...b, feedbackRating: rating, feedbackComment: comment, status: 'Completed' } : b
      ),
    }));
  };

  const submitPodRequest: StoreContextValue['submitPodRequest'] = async (input) => {
    const created: ProductOnDemandRequest = {
      ...input,
      id: `#POD-${110 + state.podRequests.length}`,
      status: 'Pending Review',
      createdAt: 'Just now',
    };
    // Try to submit on backend
    try {
      await apiClient.createProductOnDemand(created);
    } catch (error) {
      console.warn('Failed to submit POD request on backend:', error);
    }
    setState((prev) => ({
      ...prev,
      podRequests: [created, ...prev.podRequests],
      auditLog: appendAudit(prev, 'Product on Demand', `Custom request ${created.id} (${created.productTitle}) submitted`),
    }));
    trackAnalyticsEvent('submit_pod_request', { category: created.category });
    return created;
  };

  const loginAdmin = (role: 'Owner' | 'Support Staff' = 'Owner') => {
    setState((prev) => ({
      ...prev,
      adminAuthenticated: true,
      adminRole: role,
      auditLog: appendAudit(prev, role === 'Owner' ? 'Maniesh RK' : 'Operations Staff', `Signed in (${role}) via 2FA Gate`),
    }));
  };

  const setAdminRole = (role: 'Owner' | 'Support Staff') => {
    setState((prev) => ({
      ...prev,
      adminRole: role,
      auditLog: appendAudit(prev, 'Role Switch', `Switched active admin role to ${role}`),
    }));
  };

  const logoutAdmin = () => {
    setState((prev) => ({ ...prev, adminAuthenticated: false }));
    navigate('admin-login');
  };

  // Admin actions - these would typically call backend admin APIs
  const addProduct = async (input: {
    name: string;
    sku: string;
    price: number;
    mrp?: number;
    category: ProductCategory;
    subcategory?: string;
    graha?: string;
    description?: string;
    certificateAvailable?: boolean;
    naturalStatus?: Product['authenticity']['naturalStatus'];
    variants?: ProductVariant[];
  }) => {
    const mrp = Math.max(input.price, input.mrp ?? Math.round(input.price * 1.2));
    const sku = input.sku.trim() || `ALS-NEW-${state.products.length + 1}`;
    const imgKey =
      input.category === 'Gemstones'
        ? 'yellowSapphire'
        : input.category === 'Pooja Essentials'
        ? 'shriYantra'
        : input.category === 'Crystals'
        ? 'crystalTree'
        : input.category === 'Bracelets'
        ? 'tulsiMala'
        : 'rudraksha';
    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      sku,
      name: input.name.trim(),
      subtitle: 'Studio Certified · New Catalogue Item',
      brand: 'Astro Logical™',
      category: input.category,
      subcategory: input.subcategory || 'General Collection',
      graha: input.graha || 'Guru (Jupiter)',
      mrp,
      price: Math.max(100, input.price),
      gstPercent: 3,
      stock: 10,
      stockStatus: 'in_stock',
      publishStatus: 'published',
      minQty: 1,
      maxQty: 10,
      isNewArrival: true,
      tags: [input.category.toLowerCase()],
      relatedIds: ['prod-5mukhi'],
      labStandard: input.category === 'Rudraksh' ? 'X-Ray ISO' : 'ISO Verified',
      certNumber: `LC-${9950 + state.products.length}`,
      certificateAvailable: input.certificateAvailable ?? false,
      authenticity: {
        identification: input.name.trim(),
        naturalStatus: input.naturalStatus ?? 'Natural',
        source: 'Verified Studio Batch',
        testingInfo: 'Studio physical & optical verification prior to sealing.',
      },
      imageKey: imgKey,
      gallery: [{ label: 'Primary View', imageKey: imgKey, caption: input.name.trim() }],
      threeModelKind: input.category === 'Gemstones' ? 'gemstone' : input.category === 'Pooja Essentials' ? 'yantra' : 'rudraksha',
      description: input.description || 'Newly catalogued authentic Vedic artifact certified by our Muzaffarnagar studio.',
      variants:
        input.variants && input.variants.length > 0
          ? input.variants
          : [
              {
                id: `var-${Date.now()}`,
                sku,
                label: 'Standard Studio Grade',
                mrp,
                price: Math.max(100, input.price),
                stock: 10,
                imageKey: imgKey,
                available: true,
              },
            ],
      specifications: {
        origin: 'India / Nepal Studio Sourcing',
        weight: 'Standard Studio Grade',
        energized: 'Prana Pratishtha Optional',
      },
    };
    setState((prev) => ({
      ...prev,
      products: [newProduct, ...prev.products],
      auditLog: appendAudit(prev, 'Maniesh RK', `Added SKU ${newProduct.sku} (${newProduct.name})`),
    }));
  };

  const updateProduct = async (product: Product) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === product.id ? product : p)),
      auditLog: appendAudit(prev, 'Maniesh RK', `Updated product ${product.sku} (${product.name})`),
    }));
  };

  const duplicateProduct = async (productId: string) => {
    setState((prev) => {
      const src = prev.products.find((p) => p.id === productId);
      if (!src) return prev;
      const copy: Product = {
        ...src,
        id: `prod-${Date.now()}`,
        sku: `${src.sku}-COPY`,
        name: `${src.name} (Copy)`,
        publishStatus: 'draft',
      };
      return {
        ...prev,
        products: [copy, ...prev.products],
        auditLog: appendAudit(prev, 'Maniesh RK', `Duplicated ${src.sku} as draft ${copy.sku}`),
      };
    });
  };

  const deleteProduct = async (productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
      auditLog: appendAudit(prev, 'Maniesh RK', `Removed product ${productId} from catalogue`),
    }));
  };

  const adjustStock = async (productId: string, delta: number, variantId?: string) => {
    setState((prev) => {
      const target = prev.products.find((p) => p.id === productId);
      if (!target) return prev;
      const nextProducts = prev.products.map((p) => {
        if (p.id !== productId) return p;
        if (variantId) {
          const nextVars = p.variants.map((v) =>
            v.id === variantId ? { ...v, stock: Math.max(0, v.stock + delta), available: Math.max(0, v.stock + delta) > 0 } : v
          );
          const totalVStock = nextVars.reduce((s, v) => s + v.stock, 0);
          return {
            ...p,
            variants: nextVars,
            stock: totalVStock,
            stockStatus: (totalVStock === 0 ? 'out_of_stock' : totalVStock <= 4 ? 'limited_stock' : 'in_stock') as StockStatus,
          };
        }
        const nextStock = Math.max(0, p.stock + delta);
        return {
          ...p,
          stock: nextStock,
          stockStatus: (nextStock === 0 ? 'out_of_stock' : nextStock <= 4 ? 'limited_stock' : 'in_stock') as StockStatus,
        };
      });
      return {
        ...prev,
        products: nextProducts,
        auditLog: appendAudit(prev, 'Maniesh RK', `Adjusted inventory for ${target.sku}`),
      };
    });
  };

  const toggleCategoryVisibility = async (catId: ProductCategory) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === catId ? { ...c, visible: !c.visible } : c)),
    }));
  };

  const updateCategoryConfig = async (cat: CategoryConfig) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === cat.id ? cat : c)),
      auditLog: appendAudit(prev, 'Maniesh RK', `Updated category settings for ${cat.label}`),
    }));
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, awb?: string, notes?: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== orderId) return o;
        const stagesOrder: OrderStatus[] = [
          'Order Placed',
          'Order Confirmed',
          'Processing',
          'Packed',
          'Shipped',
          'Out for Delivery',
          'Delivered',
        ];
        const reachedIdx = stagesOrder.indexOf(status);
        return {
          ...o,
          status,
          awb: awb?.trim() || (status === 'Shipped' && !o.awb.startsWith('BD-') ? `BD-${Math.floor(774830000 + Math.random() * 90000)}` : o.awb),
          fulfillmentNotes: notes !== undefined ? notes : o.fulfillmentNotes,
          timeline: o.timeline.map((t) => {
            const idx = stagesOrder.indexOf(t.stage);
            return idx !== -1 && idx <= reachedIdx ? { ...t, done: true, time: t.done ? t.time : 'Updated just now' } : t;
          }),
        };
      }),
      auditLog: appendAudit(prev, 'Operations', `Order ${orderId} updated to ${status}`),
    }));
  };

  const bulkUpdateOrderStatus = async (orderIds: string[], status: OrderStatus) => {
    orderIds.forEach((id) => updateOrderStatus(id, status));
  };

  const processRefund = async (orderId: string, amount: number, type: 'Full' | 'Partial') => {
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const refund: RefundRecord = {
        id: `#RET-${3045 + prev.refunds.length}`,
        orderId,
        item: `${target.productName} (${type})`,
        amount,
        type,
        status: `Refunded via ${target.paymentMethod}`,
        expectedTimeline: 'Credited in 3–5 business days',
      };
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, paymentStatus: type === 'Full' ? 'Refunded' : 'Partially Refunded' } : o
        ),
        refunds: [refund, ...prev.refunds],
        paymentLog: [
          {
            id: `txn-ref-${Date.now()}`,
            orderId,
            customerName: target.customerName,
            method: target.paymentMethod,
            amount,
            status: 'Refunded',
            gatewayRef: `REF_${Date.now().toString().slice(-6)}`,
            timestamp: 'Just now',
          },
          ...prev.paymentLog,
        ],
        auditLog: appendAudit(prev, 'Owner', `Processed ${type} refund (₹${amount}) for ${orderId}`),
      };
    });
  };

  const resolveReturnRequest = async (orderId: string, decision: ReturnReplacementRequest['adminStatus']) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId && o.returnRequest
          ? { ...o, returnRequest: { ...o.returnRequest, adminStatus: decision } }
          : o
      ),
      auditLog: appendAudit(prev, 'Operations', `Return request for ${orderId} resolved as ${decision}`),
    }));
  };

  const moderateReview = async (reviewId: string, decision: 'Approved' | 'Flagged', adminReply?: string, featuredOnHome?: boolean) => {
    setState((prev) => ({
      ...prev,
      reviews: prev.reviews.map((r) =>
        r.id === reviewId ? { ...r, status: decision, adminReply, featuredOnHome } : r
      ),
      auditLog: appendAudit(prev, 'Maniesh RK', `Review ${reviewId} moderated: ${decision}`),
    }));
  };

  const toggleCoupon = async (code: string) => {
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.map((c) => (c.code === code ? { ...c, active: !c.active } : c)),
      auditLog: appendAudit(prev, 'Maniesh RK', `Coupon ${code} ${prev.coupons.find((c) => c.code === code)?.active ? 'deactivated' : 'activated'}`),
    }));
  };

  const addCoupon = async (coupon: Omit<PromoCoupon, 'redemptions'>) => {
    setState((prev) => ({
      ...prev,
      coupons: [{ ...coupon, redemptions: 0 }, ...prev.coupons],
      auditLog: appendAudit(prev, 'Maniesh RK', `Added coupon ${coupon.code}`),
    }));
  };

  const publishArticle = async (input: { title: string; category: JournalArticle['category']; excerpt: string }) => {
    const created: JournalArticle = {
      id: `art-${Date.now()}`,
      slug: input.title.toLowerCase().replace(/\s+/g, '-'),
      category: input.category,
      categoryLabel: input.category.charAt(0).toUpperCase() + input.category.slice(1),
      readTime: '5 min',
      title: input.title,
      excerpt: input.excerpt,
      author: 'Astro Logical™ Studio',
      reads: 0,
      status: 'Live',
      imageKey: 'heroNavagraha',
      relatedProductId: 'prod-5mukhi',
      sections: [{ heading: 'Introduction', body: input.excerpt }],
      callout: 'Explore our curated collection for authentic Vedic artifacts.',
    };
    setState((prev) => ({
      ...prev,
      articles: [created, ...prev.articles],
      auditLog: appendAudit(prev, 'Maniesh RK', `Published article: ${created.title}`),
    }));
  };

  const updateHeroConfig = async (hero: HeroConfig) => {
    setState((prev) => ({ ...prev, heroConfig: hero }));
  };

  const updateWhyChooseUs = async (points: WhyChooseUsPoint[]) => {
    setState((prev) => ({ ...prev, whyChooseUs: points }));
  };

  const updateWhatsAppConfig = async (cfg: WhatsAppConfig) => {
    setState((prev) => ({ ...prev, whatsappConfig: cfg }));
  };

  const updateFaqItems = async (items: FaqItem[]) => {
    setState((prev) => ({ ...prev, faqItems: items }));
  };

  const updateShippingRules = async (rules: ShippingRule) => {
    setState((prev) => ({ ...prev, shippingRules: rules }));
  };

  const updateSeoConfig = async (entry: SeoConfigEntry) => {
    setState((prev) => ({
      ...prev,
      seoConfigs: prev.seoConfigs.map((s) => (s.route === entry.route ? entry : s)),
    }));
  };

  const updateConsultationService = async (svc: ConsultationService) => {
    setState((prev) => ({
      ...prev,
      consultationServices: prev.consultationServices.map((s) => (s.id === svc.id ? svc : s)),
    }));
  };

  const toggleBlockedDate = async (date: string) => {
    setState((prev) => ({
      ...prev,
      blockedDates: prev.blockedDates.includes(date)
        ? prev.blockedDates.filter((d) => d !== date)
        : [...prev.blockedDates, date],
    }));
  };

  const updateConsultationStatus = async (bookingId: string, status: ConsultationBooking['status']) => {
    setState((prev) => ({
      ...prev,
      consultations: prev.consultations.map((b) => (b.id === bookingId ? { ...b, status } : b)),
    }));
  };

  const quotePodRequest = async (id: string, quotedPrice: number, estimatedTimeline: string, status: ProductOnDemandRequest['status'], adminNotes?: string) => {
    setState((prev) => ({
      ...prev,
      podRequests: prev.podRequests.map((p) =>
        p.id === id ? { ...p, quotedPrice, estimatedTimeline, status, adminNotes } : p
      ),
      auditLog: appendAudit(prev, 'Maniesh RK', `Quoted POD request ${id}: ₹${quotedPrice}`),
    }));
  };

  const replySupportTicket = async (ticketId: string, message: string) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? { ...t, replies: [...t.replies, { sender: 'Studio Support', message, timestamp: 'Just now' }], status: 'In Review' }
          : t
      ),
      auditLog: appendAudit(prev, 'Support', `Replied to ticket ${ticketId}`),
    }));
  };

  const setBestSellerMode = async (mode: 'auto' | 'manual') => {
    setState((prev) => ({ ...prev, bestSellerMode: mode }));
  };

  const updateSettings = async (settings: StudioSettings) => {
    setState((prev) => ({ ...prev, settings }));
  };

  const exportBackupJson = () => JSON.stringify(state, null, 2);

  const restoreBackupJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      setState((prev) => ({ ...prev, ...parsed }));
      return true;
    } catch {
      return false;
    }
  };

  const resetDemoData = () => {
    setState(DEFAULT_STATE);
  };

  const value = useMemo<StoreContextValue>(
    () => ({
      ...state,
      route,
      selectedProductId,
      selectedCategoryFilter,
      selectedSubcategoryFilter,
      selectedFeaturedGroup,
      selectedArticleSlug,
      selectedConsultationService,
      selectedLegalDoc,
      searchQuery,
      buyNowItem,
      lastMiniCartToast,
      isLoading,
      navigate,
      setSearchQuery,
      setSelectedCategoryFilter,
      setSelectedSubcategoryFilter,
      setSelectedFeaturedGroup,
      setSelectedLegalDoc,
      dismissMiniCartToast: () => setLastMiniCartToast(null),
      addToCart,
      startBuyNow,
      clearBuyNow,
      updateCartQuantity,
      setCartQuantityDirect,
      removeFromCart,
      toggleWishlist,
      verifyPinCode,
      placeOrder,
      retryOrderPayment,
      cancelOrder,
      requestReturnOrReplacement,
      signInWithGoogle,
      signInWithOtp,
      signOutCustomer,
      logoutAllDevices,
      updateProfile,
      addAddress,
      updateAddress,
      deleteAddress,
      submitProductReview,
      voteReviewHelpful,
      submitSupportTicket,
      subscribeNewsletter,
      unsubscribeNewsletter,
      bookConsultation,
      rescheduleConsultation,
      cancelConsultation,
      submitConsultationFeedback,
      submitPodRequest,
      loginAdmin,
      setAdminRole,
      logoutAdmin,
      addProduct,
      updateProduct,
      duplicateProduct,
      deleteProduct,
      adjustStock,
      toggleCategoryVisibility,
      updateCategoryConfig,
      updateOrderStatus,
      bulkUpdateOrderStatus,
      processRefund,
      resolveReturnRequest,
      moderateReview,
      toggleCoupon,
      addCoupon,
      publishArticle,
      updateHeroConfig,
      updateWhyChooseUs,
      updateWhatsAppConfig,
      updateFaqItems,
      updateShippingRules,
      updateSeoConfig,
      updateConsultationService,
      toggleBlockedDate,
      updateConsultationStatus,
      quotePodRequest,
      replySupportTicket,
      setBestSellerMode,
      updateSettings,
      exportBackupJson,
      restoreBackupJson,
      resetDemoData,
    }),
    [
      state,
      route,
      selectedProductId,
      selectedCategoryFilter,
      selectedSubcategoryFilter,
      selectedFeaturedGroup,
      selectedArticleSlug,
      selectedConsultationService,
      selectedLegalDoc,
      searchQuery,
      buyNowItem,
      lastMiniCartToast,
      isLoading,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
};