import {
  Address,
  AuditLogEntry,
  CartItem,
  CategoryConfig,
  ConsultantProfile,
  ConsultationBooking,
  ConsultationService,
  ConsultationSlot,
  CustomerRecord,
  FaqItem,
  HeroConfig,
  JournalArticle,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  PinServiceabilityResult,
  Product,
  ProductOnDemandRequest,
  ProductVariant,
  PromoCoupon,
  ReturnReplacementRequest,
  ReviewModerationItem,
  SeoConfigEntry,
  ShippingRule,
  StudioSettings,
  UserProfile,
  WhatsAppConfig,
  WhyChooseUsPoint,
} from '../types/store';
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

const API_BASE = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '';

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchWithAuth<T>(path: string, init?: RequestInit): Promise<T | null> {
  if (!API_BASE) return null;
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
        ...(init?.headers ?? {}),
      },
      ...init,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// Local pincode serviceability check using shipping rules
export function checkPinServiceability(
  pincode: string,
  orderValue: number,
  shippingRules: ShippingRule
): PinServiceabilityResult {
  const pin = pincode.trim();
  const isValidPin = /^\d{6}$/.test(pin);
  
  if (!isValidPin) {
    return {
      pincode: pin,
      serviceable: false,
      city: '',
      state: '',
      stateCode: '',
      estimatedDays: 0,
      estimatedDateLabel: '',
      shippingFee: 0,
      codAvailable: false,
      codFee: 0,
      courierName: '',
      dispatchSla: '',
      message: 'Please enter a valid 6-digit PIN code.',
    };
  }

  // For demo purposes, assume all valid pincodes are serviceable
  // In production, this would check against a pincode database
  const firstDigit = parseInt(pin[0], 10);
  let shippingFee = shippingRules.restOfIndiaRate;
  let estimatedDays = 5;
  let zone = 'Rest of India';
  
  // North zone (Delhi, Punjab, Haryana, UP, Uttarakhand, HP, J&K, Ladakh, Chandigarh)
  const northZonePrefixes = [1, 2];
  // Remote zone (North East, Islands, etc.)
  const remoteZonePrefixes = [7, 8];
  
  if (northZonePrefixes.includes(firstDigit)) {
    shippingFee = shippingRules.northZoneRate;
    estimatedDays = 3;
    zone = 'North Zone';
  } else if (remoteZonePrefixes.includes(firstDigit)) {
    shippingFee = shippingRules.remoteZoneRate;
    estimatedDays = 7;
    zone = 'Remote Zone';
  }

  // Free shipping threshold
  if (orderValue >= shippingRules.freeShippingThreshold) {
    shippingFee = 0;
  }

  const codAvailable = orderValue <= shippingRules.codMaxOrderValue;
  const codFee = codAvailable ? shippingRules.codCharge : 0;

  const stateMap: Record<number, { state: string; stateCode: string; city: string }> = {
    1: { state: 'Delhi', stateCode: 'DL', city: 'New Delhi' },
    2: { state: 'Uttar Pradesh', stateCode: 'UP', city: 'Lucknow' },
    3: { state: 'Punjab', stateCode: 'PB', city: 'Chandigarh' },
    4: { state: 'Gujarat', stateCode: 'GJ', city: 'Ahmedabad' },
    5: { state: 'Maharashtra', stateCode: 'MH', city: 'Mumbai' },
    6: { state: 'Karnataka', stateCode: 'KA', city: 'Bengaluru' },
    7: { state: 'West Bengal', stateCode: 'WB', city: 'Kolkata' },
    8: { state: 'Tamil Nadu', stateCode: 'TN', city: 'Chennai' },
  };

  const stateInfo = stateMap[firstDigit] || { state: 'India', stateCode: 'IN', city: 'Unknown' };

  const estimatedDate = new Date();
  estimatedDate.setDate(estimatedDate.getDate() + estimatedDays);
  const estimatedDateLabel = estimatedDate.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  return {
    pincode: pin,
    serviceable: true,
    city: stateInfo.city,
    state: stateInfo.state,
    stateCode: stateInfo.stateCode,
    estimatedDays,
    estimatedDateLabel,
    shippingFee,
    codAvailable,
    codFee,
    courierName: 'Shiprocket',
    dispatchSla: '1-2 business days',
    message: `Serviceable via ${zone}. Estimated delivery: ${estimatedDays} business days.`,
  };
}

function transformProduct(backendProduct: Record<string, unknown>): Product {
  const bp = backendProduct as any;
  return {
    id: String(bp.id),
    sku: String(bp.sku || ''),
    name: String(bp.name),
    subtitle: String(bp.subtitle || ''),
    brand: String(bp.brand || 'Astro Logical™'),
    category: String(bp.category?.name || bp.categoryId || 'Rudraksh') as Product['category'],
    subcategory: String(bp.subcategory?.name || bp.subcategoryId || 'General Collection'),
    graha: String(bp.graha || 'Guru (Jupiter)'),
    mrp: Number(bp.mrp || bp.price),
    price: Number(bp.price),
    gstPercent: Number(bp.gstPercent || 3),
    offerValidUntil: bp.offerValidUntil ? String(bp.offerValidUntil) : undefined,
    stock: Number(bp.stockQuantity || bp.stock || 0),
    stockStatus: (bp.stockStatus || (Number(bp.stockQuantity || bp.stock || 0) <= 0 ? 'out_of_stock' : 'in_stock')) as Product['stockStatus'],
    publishStatus: (bp.status === 'active' ? 'published' : bp.status === 'draft' ? 'draft' : 'hidden') as Product['publishStatus'],
    minQty: Number(bp.minQty || 1),
    maxQty: Number(bp.maxQty || 10),
    isBestSeller: Boolean(bp.isBestSeller),
    isNewArrival: Boolean(bp.isNewArrival),
    featuredGroup: bp.featuredGroup as Product['featuredGroup'] | undefined,
    tags: bp.tags ? (Array.isArray(bp.tags) ? bp.tags : String(bp.tags).split(',')) : [],
    relatedIds: Array.isArray(bp.relatedIds) ? bp.relatedIds.map(String) : [],
    labStandard: String(bp.labStandard || 'ISO Verified'),
    certNumber: String(bp.certificateNumber || `LC-${10000 + Math.floor(Math.random() * 1000)}`),
    certificateAvailable: Boolean(bp.certificateAvailable || bp.isCertified),
    certificateLab: bp.certificateLab ? String(bp.certificateLab) : undefined,
    certificateDate: bp.certificateDate ? String(bp.certificateDate) : undefined,
    certificateSummary: bp.certificateSummary ? String(bp.certificateSummary) : undefined,
    authenticity: {
      identification: String(bp.authenticityStatus || bp.name),
      naturalStatus: (bp.authenticityStatus || 'Natural') as Product['authenticity']['naturalStatus'],
      source: String(bp.sourceInfo || bp.origin || 'Verified Studio Batch'),
      testingInfo: String(bp.testingInfo || 'Studio physical & optical verification prior to sealing.'),
    },
    imageKey: mapImageKey(String(bp.category?.name || bp.categoryId || 'rudraksha')),
    gallery: bp.images && Array.isArray(bp.images)
      ? bp.images.map((img: Record<string, unknown>, idx: number) => ({
          label: String(img.alt || `View ${idx + 1}`),
          imageKey: mapImageKey(String(bp.category?.name || bp.categoryId || 'rudraksha')),
          caption: String(img.alt || bp.name),
        }))
      : [{ label: 'Primary View', imageKey: mapImageKey(String(bp.category?.name || bp.categoryId || 'rudraksha')), caption: String(bp.name) }],
    threeModelKind: mapThreeModelKind(String(bp.category?.name || bp.categoryId || 'rudraksha')),
    description: String(bp.description || 'Authentic Vedic artifact certified by our studio.'),
    variants: bp.optionGroups && Array.isArray(bp.optionGroups)
      ? bp.optionGroups.flatMap((og: Record<string, unknown>) =>
          (og.choices as Array<Record<string, unknown>> || []).map((choice: Record<string, unknown>) => {
            const ch = choice as any;
            return {
              id: String(ch.id),
              sku: String(ch.sku || bp.sku),
              label: String(ch.name || ch.label || 'Standard'),
              mukhi: Number(ch.mukhiCount || bp.mukhiCount || 0) || undefined,
              beadSizeMm: Number(ch.beadSizeMm || bp.beadSizeMm || 0) || undefined,
              braceletSize: ch.braceletSize as ProductVariant['braceletSize'] | undefined,
              customSizeCharge: Number(ch.customSizeCharge || 200) || undefined,
              mounting: ch.mounting ? String(ch.mounting) : undefined,
              color: ch.colour ? String(ch.colour) : undefined,
              material: ch.material ? String(ch.material) : undefined,
              weight: ch.weight ? String(ch.weight) : undefined,
              mrp: Number(ch.mrp || ch.price || bp.mrp || bp.price),
              price: Number(ch.price || bp.price),
              stock: Number(ch.stockQuantity || bp.stockQuantity || 0),
              imageKey: mapImageKey(String(bp.category?.name || bp.categoryId || 'rudraksha')),
              available: Number(ch.stockQuantity || bp.stockQuantity || 0) > 0,
            };
          })
        )
      : [{
        id: `var-${bp.id}`,
        sku: String(bp.sku),
        label: 'Standard Studio Grade',
        mrp: Number(bp.mrp || bp.price),
        price: Number(bp.price),
        stock: Number(bp.stockQuantity || bp.stock || 0),
        imageKey: mapImageKey(String(bp.category?.name || bp.categoryId || 'rudraksha')),
        available: Number(bp.stockQuantity || bp.stock || 0) > 0,
      }],
    specifications: {
      type: bp.type ? String(bp.type) : undefined,
      size: bp.size ? String(bp.size) : undefined,
      length: bp.lengthMm ? `${bp.lengthMm} mm` : undefined,
      weight: bp.weight ? String(bp.weight) : undefined,
      colour: bp.colour ? String(bp.colour) : undefined,
      material: bp.material ? String(bp.material) : undefined,
      shape: bp.shape ? String(bp.shape) : undefined,
      beadSize: bp.beadSizeMm ? `${bp.beadSizeMm} mm` : undefined,
      beadCount: bp.beadCount ? String(bp.beadCount) : undefined,
      packageContents: '1 Item, Certificate, Care Card',
      origin: bp.origin ? String(bp.origin) : undefined,
      energized: 'Prana Pratishtha Optional',
      customFields: [],
    },
  };
}

function mapImageKey(category: string): Product['imageKey'] {
  const cat = category.toLowerCase();
  if (cat.includes('gemstone') || cat.includes('sapphire') || cat.includes('pukhraj') || cat.includes('neelam') || cat.includes('emerald') || cat.includes('ruby') || cat.includes('coral')) return 'yellowSapphire';
  if (cat.includes('crystal') || cat.includes('pyrite') || cat.includes('quartz') || cat.includes('amethyst') || cat.includes('citrine')) return 'crystalTree';
  if (cat.includes('bracelet') || cat.includes('mala') || cat.includes('tulsi') || cat.includes('karungali')) return 'tulsiMala';
  if (cat.includes('pooja') || cat.includes('yantra') || cat.includes('shri') || cat.includes('meru')) return 'shriYantra';
  if (cat.includes('shankh') || cat.includes('dakshinavarti') || cat.includes('valampuri') || cat.includes('conch')) return 'shankh';
  if (cat.includes('mist') || cat.includes('spray') || cat.includes('aroma') || cat.includes('chandan') || cat.includes('guggal') || cat.includes('loban')) return 'heroNavagraha';
  return 'rudraksha';
}

function mapThreeModelKind(category: string): Product['threeModelKind'] {
  const cat = category.toLowerCase();
  if (cat.includes('gemstone') || cat.includes('sapphire') || cat.includes('pukhraj') || cat.includes('neelam') || cat.includes('emerald') || cat.includes('ruby') || cat.includes('coral')) return 'gemstone';
  if (cat.includes('crystal') || cat.includes('pyrite') || cat.includes('quartz') || cat.includes('amethyst') || cat.includes('citrine')) return 'crystal';
  if (cat.includes('pooja') || cat.includes('yantra') || cat.includes('shri') || cat.includes('meru') || cat.includes('mist') || cat.includes('spray') || cat.includes('aroma')) return 'yantra';
  return 'rudraksha';
}

function transformOrder(backendOrder: Record<string, unknown>): Order {
  const bo = backendOrder as any;
  const items = (bo.items as Array<Record<string, unknown>> || []).map((item: Record<string, unknown>) => {
    const it = item as any;
    return {
      productId: String(it.productId || it.product?.id || ''),
      sku: String(it.sku || it.product?.sku || ''),
      name: String(it.name || it.product?.name || ''),
      variantLabel: String(it.variantLabel || it.variant || ''),
      quantity: Number(it.quantity || 1),
      unitPrice: Number(it.unitPrice || it.price || 0),
      unitMrp: Number(it.unitMrp || it.mrp || 0),
      customNotes: it.customNotes ? String(it.customNotes) : undefined,
      imageKey: mapImageKey(String(it.category || 'rudraksha')),
    };
  });

  return {
    id: String(backendOrder.id),
    placedDate: String(backendOrder.placedDate || new Date(String(backendOrder.createdAt || Date.now())).toLocaleDateString('en-IN')),
    customerName: String(backendOrder.customerName || backendOrder.user?.name || ''),
    customerPhone: String(backendOrder.customerPhone || backendOrder.user?.phone || ''),
    customerEmail: String(backendOrder.customerEmail || backendOrder.user?.email || ''),
    destination: String(backendOrder.destination || `${backendOrder.city || ''}, ${backendOrder.stateCode || ''}`),
    pincode: String(backendOrder.pincode || ''),
    shippingAddressText: String(backendOrder.shippingAddressText || backendOrder.address || ''),
    billingAddressText: String(backendOrder.billingAddressText || backendOrder.address || ''),
    productId: String(backendOrder.productId || items[0]?.productId || ''),
    productName: String(backendOrder.productName || items[0]?.name || ''),
    subtitle: String(backendOrder.subtitle || items[0]?.sku || ''),
    items,
    quantity: Number(backendOrder.quantity || items.reduce((s: number, i) => s + i.quantity, 0)),
    labCert: String(backendOrder.labCert || backendOrder.certificateNumber || 'Standard QC'),
    courierName: String(backendOrder.courierName || 'Shiprocket'),
    awb: String(backendOrder.awb || 'Assigned at Packing'),
    subtotal: Number(backendOrder.subtotal || 0),
    couponCode: backendOrder.couponCode ? String(backendOrder.couponCode) : undefined,
    couponDiscount: Number(backendOrder.couponDiscount || 0),
    firstSignInDiscount: Number(backendOrder.firstSignInDiscount || 0),
    shippingFee: Number(backendOrder.shippingFee || 0),
    codFee: Number(backendOrder.codFee || 0),
    gstAmount: Number(backendOrder.gstAmount || 0),
    cgstAmount: Number(backendOrder.cgstAmount || 0),
    sgstAmount: Number(backendOrder.sgstAmount || 0),
    igstAmount: Number(backendOrder.igstAmount || 0),
    amount: Number(backendOrder.amount || backendOrder.total || 0),
    paymentMethod: (backendOrder.paymentMethod || 'UPI') as Order['paymentMethod'],
    paymentStatus: (backendOrder.paymentStatus || 'Paid') as Order['paymentStatus'],
    transactionId: String(backendOrder.transactionId || `PAY_${Date.now()}`),
    status: (backendOrder.status || 'Order Placed') as Order['status'],
    fulfillmentNotes: backendOrder.fulfillmentNotes ? String(backendOrder.fulfillmentNotes) : undefined,
    returnRequest: backendOrder.returnRequest ? {
      type: String((backendOrder.returnRequest as Record<string, unknown>).type) as ReturnReplacementRequest['type'],
      reason: String((backendOrder.returnRequest as Record<string, unknown>).reason),
      photoNote: (backendOrder.returnRequest as Record<string, unknown>).photoNote ? String((backendOrder.returnRequest as Record<string, unknown>).photoNote) : undefined,
      requestedAt: String((backendOrder.returnRequest as Record<string, unknown>).requestedAt),
      adminStatus: String((backendOrder.returnRequest as Record<string, unknown>).adminStatus) as ReturnReplacementRequest['adminStatus'],
    } : undefined,
    timeline: (backendOrder.timeline as Array<Record<string, unknown>> || []).map((t: Record<string, unknown>) => ({
      stage: String(t.stage) as OrderStatus,
      time: String(t.time),
      done: Boolean(t.done),
    })),
    imageKey: items[0]?.imageKey || 'rudraksha',
  };
}

export const apiClient = {
  isRemoteConnected: () => Boolean(API_BASE),

  fetchProducts: async (): Promise<Product[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: { products: Record<string, unknown>[] } }>('/products?limit=100');
    return data?.data?.products?.map(transformProduct) ?? [];
  },

  fetchCategories: async (): Promise<CategoryConfig[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: Record<string, unknown>[] }>('/categories');
    return data?.data as CategoryConfig[] ?? [];
  },

  fetchOrders: async (): Promise<Order[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: Record<string, unknown>[] }>('/orders');
    return data?.data?.map(transformOrder) ?? [];
  },

  fetchProfile: async (): Promise<UserProfile | null> => {
    const data = await fetchWithAuth<{ success: boolean; data: Record<string, unknown> }>('/users/profile');
    return data?.data as UserProfile ?? null;
  },

  // Methods that fall back to seed data when API is not available
  fetchConsultationServices: async (): Promise<ConsultationService[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: ConsultationService[] }>('/consultation-services');
    return data?.data ?? INITIAL_CONSULTATION_SERVICES;
  },

  fetchConsultants: async (): Promise<ConsultantProfile[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: ConsultantProfile[] }>('/consultants');
    return data?.data ?? INITIAL_CONSULTANTS;
  },

  fetchConsultationSlots: async (): Promise<ConsultationSlot[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: ConsultationSlot[] }>('/consultation-slots');
    return data?.data ?? INITIAL_CONSULTATION_SLOTS;
  },

  fetchCoupons: async (): Promise<PromoCoupon[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: PromoCoupon[] }>('/coupons');
    return data?.data ?? INITIAL_COUPONS;
  },

  fetchReviews: async (): Promise<ReviewModerationItem[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: ReviewModerationItem[] }>('/reviews');
    return data?.data ?? INITIAL_REVIEWS;
  },

  fetchArticles: async (): Promise<JournalArticle[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: JournalArticle[] }>('/articles');
    return data?.data ?? INITIAL_ARTICLES;
  },

  fetchCustomers: async (): Promise<CustomerRecord[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: CustomerRecord[] }>('/customers');
    return data?.data ?? INITIAL_CUSTOMERS;
  },

  fetchAuditLog: async (): Promise<AuditLogEntry[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: AuditLogEntry[] }>('/audit-log');
    return data?.data ?? INITIAL_AUDIT_LOG;
  },

  fetchSettings: async (): Promise<StudioSettings> => {
    const data = await fetchWithAuth<{ success: boolean; data: StudioSettings }>('/settings');
    return data?.data ?? INITIAL_SETTINGS;
  },

  fetchHeroConfig: async (): Promise<HeroConfig> => {
    const data = await fetchWithAuth<{ success: boolean; data: HeroConfig }>('/hero-config');
    return data?.data ?? INITIAL_HERO_CONFIG;
  },

  fetchWhyChooseUs: async (): Promise<WhyChooseUsPoint[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: WhyChooseUsPoint[] }>('/why-choose-us');
    return data?.data ?? INITIAL_WHY_CHOOSE_US;
  },

  fetchWhatsAppConfig: async (): Promise<WhatsAppConfig> => {
    const data = await fetchWithAuth<{ success: boolean; data: WhatsAppConfig }>('/whatsapp-config');
    return data?.data ?? INITIAL_WHATSAPP_CONFIG;
  },

  fetchFaqItems: async (): Promise<FaqItem[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: FaqItem[] }>('/faq-items');
    return data?.data ?? INITIAL_FAQ_ITEMS;
  },

  fetchShippingRules: async (): Promise<ShippingRule> => {
    const data = await fetchWithAuth<{ success: boolean; data: ShippingRule }>('/shipping-rules');
    return data?.data ?? INITIAL_SHIPPING_RULE;
  },

  fetchSeoConfigs: async (): Promise<SeoConfigEntry[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: SeoConfigEntry[] }>('/seo-configs');
    return data?.data ?? INITIAL_SEO_CONFIGS;
  },

  fetchPodRequests: async (): Promise<ProductOnDemandRequest[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: ProductOnDemandRequest[] }>('/product-on-demand');
    return data?.data ?? INITIAL_POD_REQUESTS;
  },

  fetchSubscribers: async (): Promise<NewsletterSubscriber[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: NewsletterSubscriber[] }>('/newsletter/subscribers');
    return data?.data ?? INITIAL_SUBSCRIBERS;
  },

  createOrder: (payload: Partial<Order>) =>
    fetchWithAuth<Order>('/orders', { method: 'POST', body: JSON.stringify(payload) }),

  createConsultation: (payload: Partial<ConsultationBooking>) =>
    fetchWithAuth<ConsultationBooking>('/consultations', { method: 'POST', body: JSON.stringify(payload) }),

  createProductOnDemand: (payload: Partial<ProductOnDemandRequest>) =>
    fetchWithAuth<ProductOnDemandRequest>('/product-on-demand', { method: 'POST', body: JSON.stringify(payload) }),

  subscribeNewsletter: (payload: NewsletterSubscriber) =>
    fetchWithAuth<NewsletterSubscriber>('/newsletter/subscribe', { method: 'POST', body: JSON.stringify(payload) }),

  fetchProductById: async (id: string): Promise<Product | null> => {
    const data = await fetchWithAuth<{ success: boolean; data: Record<string, unknown> }>(`/products/${id}`);
    return data?.data ? transformProduct(data.data) : null;
  },

  fetchRelatedProducts: async (id: string) => {
    const data = await fetchWithAuth<{ success: boolean; data: { subcategoryProducts: Record<string, unknown>[]; categoryProducts: Record<string, unknown>[] } }>(`/products/${id}/related`);
    return {
      subcategoryProducts: data?.data?.subcategoryProducts?.map(transformProduct) ?? [],
      categoryProducts: data?.data?.categoryProducts?.map(transformProduct) ?? [],
    };
  },

  fetchBestSellers: async (): Promise<Product[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: { products: Record<string, unknown>[] } }>('/products/best-sellers?limit=8');
    return data?.data?.products?.map(transformProduct) ?? [];
  },

  fetchFeaturedProducts: async (): Promise<Product[]> => {
    const data = await fetchWithAuth<{ success: boolean; data: { products: Record<string, unknown>[] } }>('/products/featured?limit=8');
    return data?.data?.products?.map(transformProduct) ?? [];
  },

  login: async (email: string, password: string) => {
    if (!API_BASE) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.data?.token) {
        localStorage.setItem('authToken', data.data.token);
      }
      return data.data;
    } catch {
      return null;
    }
  },

  register: async (name: string, email: string, password: string) => {
    if (!API_BASE) return null;
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.data?.token) {
        localStorage.setItem('authToken', data.data.token);
      }
      return data.data;
    } catch {
      return null;
    }
  },

  logout: () => {
    localStorage.removeItem('authToken');
  },

  checkPinServiceability: async (pincode: string, orderValue: number): Promise<PinServiceabilityResult | null> => {
    const data = await fetchWithAuth<{ success: boolean; data: PinServiceabilityResult }>(`/shiprocket/check-pincode?pincode=${pincode}&orderValue=${orderValue}`);
    return data?.data ?? null;
  },

  applyCoupon: async (code: string, orderValue: number) => {
    const data = await fetchWithAuth<{ success: boolean; data: { valid: boolean; discount: number; type: string } }>(`/coupons/validate?code=${code}&orderValue=${orderValue}`);
    return data?.data ?? { valid: false, discount: 0, type: 'percentage' };
  },
};

export { transformProduct, transformOrder, mapImageKey, mapThreeModelKind };

// GST breakdown calculation
export interface GstBreakdown {
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  totalTax: number;
  baseValue: number;
  isIntraState: boolean;
}

export function calculateGstBreakdown(amount: number, stateCode: string, gstPercent: number): GstBreakdown {
  // For intra-state (same state): CGST + SGST = GST%
  // For inter-state (different state): IGST = GST%
  // Assuming the business is registered in UP (Uttar Pradesh) based on the default 'UP' in CartCheckoutPage
  const businessState = 'UP';
  const isIntraState = stateCode.toUpperCase() === businessState;
  const gstAmount = Math.round(amount * gstPercent / 100);
  
  if (isIntraState) {
    const cgst = Math.round(gstAmount / 2);
    const sgst = gstAmount - cgst;
    return { cgst, sgst, igst: 0, total: gstAmount, totalTax: gstAmount, baseValue: amount, isIntraState: true };
  } else {
    return { cgst: 0, sgst: 0, igst: gstAmount, total: gstAmount, totalTax: gstAmount, baseValue: amount, isIntraState: false };
  }
}