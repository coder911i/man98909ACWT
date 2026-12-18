export type PageRoute =
  | 'home'
  | 'shop'
  | 'product'
  | 'cart'
  | 'wishlist'
  | 'orders'
  | 'profile'
  | 'contact'
  | 'faq'
  | 'navagraha'
  | 'solar-system'
  | 'numerology'
  | 'vastu'
  | 'astrology'
  | 'about'
  | 'product-on-demand'
  | 'legal'
  | 'journal'
  | 'article'
  | 'admin-login'
  | 'admin-dashboard'
  | 'admin-products'
  | 'admin-orders'
  | 'admin-customers'
  | 'admin-cms'
  | 'admin-settings';

export type LegalDocKey = 'privacy' | 'terms' | 'shipping' | 'refund' | 'business-gst';

export type ProductCategory =
  | 'Rudraksh'
  | 'Gemstones'
  | 'Crystals'
  | 'Bracelets'
  | 'Pooja Essentials'
  | 'Sacred Devotional Mist';

export type FeaturedGroupName =
  | 'Premium Rudraksh'
  | 'Special Gemstone Bracelets'
  | 'Exclusive Pooja Products'
  | 'AMMOGH™ Premium Collection';

export type StockStatus = 'in_stock' | 'limited_stock' | 'out_of_stock' | 'pre_order';
export type PublishStatus = 'published' | 'draft' | 'hidden';

export type ImageKey =
  | 'rudraksha'
  | 'yellowSapphire'
  | 'blueSapphire'
  | 'shriYantra'
  | 'shankh'
  | 'heroNavagraha'
  | 'tulsiMala'
  | 'crystalTree';

export interface ProductVariant {
  id: string;
  sku: string;
  label: string;
  mukhi?: number;
  beadSizeMm?: number;
  braceletSize?: 'S' | 'M' | 'L' | 'XL' | 'Custom';
  customSizeCharge?: number;
  mounting?: string;
  color?: string;
  material?: string;
  weight?: string;
  mrp: number;
  price: number;
  stock: number;
  imageKey: ImageKey;
  available: boolean;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  brand?: string;
  category: ProductCategory;
  subcategory: string;
  graha: string;
  mrp: number;
  price: number;
  gstPercent: number;
  offerValidUntil?: string;
  stock: number;
  stockStatus: StockStatus;
  publishStatus: PublishStatus;
  minQty: number;
  maxQty: number;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  featuredGroup?: FeaturedGroupName;
  tags: string[];
  relatedIds: string[];
  labStandard: string;
  certNumber: string;
  certificateAvailable: boolean;
  certificateLab?: string;
  certificateDate?: string;
  certificateSummary?: string;
  authenticity: {
    identification: string;
    naturalStatus: 'Natural' | 'Lab-Grown' | 'Treated' | 'Untreated' | 'Handcrafted';
    source: string;
    testingInfo: string;
  };
  imageKey: ImageKey;
  gallery: { label: string; imageKey: ImageKey; caption: string }[];
  threeModelKind?: 'rudraksha' | 'yantra' | 'gemstone' | 'crystal';
  description: string;
  variants: ProductVariant[];
  specifications: {
    type?: string;
    size?: string;
    length?: string;
    weight?: string;
    colour?: string;
    material?: string;
    shape?: string;
    beadSize?: string;
    beadCount?: string;
    packageContents?: string;
    origin?: string;
    energized?: string;
    customFields?: { label: string; value: string }[];
  };
}

export interface CartItem {
  lineId: string;
  productId: string;
  variantId?: string;
  sku: string;
  variantLabel: string;
  mukhi?: number;
  beadSizeMm?: number;
  braceletSize?: 'S' | 'M' | 'L' | 'XL' | 'Custom';
  customBraceletInches?: string;
  customSizeCharge?: number;
  quantity: number;
  unitPrice: number;
  unitMrp: number;
  energizeRequested: boolean;
  imageKey: ImageKey;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Order Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested';

export type PaymentMethod = 'UPI' | 'Card' | 'NetBanking' | 'COD';
export type PaymentStatus = 'Paid' | 'Pending COD' | 'Failed' | 'Refunded' | 'Partially Refunded';

export interface OrderLineItem {
  productId: string;
  sku: string;
  name: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  unitMrp: number;
  customNotes?: string;
  imageKey: ImageKey;
}

export interface ReturnReplacementRequest {
  type: 'Return' | 'Replacement' | 'Cancellation';
  reason: string;
  photoNote?: string;
  requestedAt: string;
  adminStatus: 'Pending Review' | 'Approved · Reverse Pickup Scheduled' | 'Approved · Refunded' | 'Rejected';
}

export interface Order {
  id: string;
  placedDate: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  destination: string;
  pincode: string;
  shippingAddressText: string;
  billingAddressText: string;
  productId: string;
  productName: string;
  subtitle: string;
  items: OrderLineItem[];
  quantity: number;
  labCert: string;
  courierName: string;
  awb: string;
  subtotal: number;
  couponCode?: string;
  couponDiscount: number;
  firstSignInDiscount: number;
  shippingFee: number;
  codFee: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId: string;
  status: OrderStatus;
  fulfillmentNotes?: string;
  returnRequest?: ReturnReplacementRequest;
  timeline: { stage: OrderStatus; time: string; done: boolean }[];
  imageKey: ImageKey;
}

export interface PaymentLogEntry {
  id: string;
  orderId: string;
  customerName: string;
  method: PaymentMethod;
  amount: number;
  status: 'Captured' | 'Failed' | 'Refunded' | 'COD Pending';
  gatewayRef: string;
  timestamp: string;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  item: string;
  amount: number;
  type: 'Full' | 'Partial';
  status: string;
  expectedTimeline: string;
}

export interface Address {
  id: string;
  label: string;
  street: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  isDefault: boolean;
}

export interface UserSession {
  id: string;
  device: string;
  location: string;
  lastActive: string;
  current: boolean;
}

export interface UserProfile {
  fullName: string;
  phone: string;
  email: string;
  emailUpdates: boolean;
  isSignedIn: boolean;
  authProvider: 'Guest' | 'Google OAuth' | 'Mobile OTP';
  googleFirstDiscountEligible: boolean;
  sessions: UserSession[];
}

export interface SupportTicketReply {
  sender: 'Customer' | 'Studio Support';
  message: string;
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  name: string;
  email: string;
  orderId?: string;
  message: string;
  createdAt: string;
  status: 'Received' | 'In Review' | 'Resolved';
  replies: SupportTicketReply[];
}

export interface GrahaItem {
  key: string;
  name: string;
  dotColorClass: string;
  tag: string;
  metal: string;
  title: string;
  desc: string;
  mantra: string;
  prodId: string;
  prodName: string;
  prodPrice: string;
  imageKey: ImageKey;
  orbitRadius: number;
  orbitSpeed: number;
  planetHex: string;
}

export interface JournalArticle {
  id: string;
  slug: string;
  category: 'rudraksha' | 'gemstones' | 'rituals';
  categoryLabel: string;
  readTime: string;
  title: string;
  excerpt: string;
  author: string;
  reads: number;
  status: 'Live' | 'Draft';
  featured?: boolean;
  imageKey: ImageKey;
  relatedProductId: string;
  sections: {
    heading: string;
    body: string;
  }[];
  callout: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  ordersCount: number;
  lifetimeValue: number;
  tier: 'VIP Collector' | 'Verified' | 'Standard';
}

export interface ReviewModerationItem {
  id: string;
  productId: string;
  customerName: string;
  ratingValue: number;
  rating: string;
  comment: string;
  photoNote?: string;
  date: string;
  verifiedPurchase: boolean;
  helpfulCount: number;
  featuredOnHome?: boolean;
  adminReply?: string;
  status: 'Pending' | 'Approved' | 'Flagged';
}

export interface PromoCoupon {
  code: string;
  description: string;
  type: 'percentage' | 'fixed' | 'free_shipping' | 'first_order';
  discountPercent: number;
  fixedAmount?: number;
  minOrderValue: number;
  usageLimit: number;
  expiresAt: string;
  categoryFilter?: ProductCategory;
  redemptions: number;
  active: boolean;
}

export type ConsultationServiceType = 'Astrology' | 'Numerology' | 'Mobile Numerology' | 'Vastu';
export type ConsultationMode = 'Call' | 'Video' | 'In Person';

export interface ConsultationService {
  id: ConsultationServiceType;
  title: string;
  durationMinutes: number;
  price: number;
  modes: ConsultationMode[];
  description: string;
  deliverables: string[];
  visible: boolean;
}

export interface ConsultantProfile {
  id: string;
  name: string;
  expertise: ConsultationServiceType[];
  languages: string[];
  experienceYears: number;
  bio: string;
  imageKey: ImageKey;
}

export interface ConsultationSlot {
  id: string;
  timeLabel: string;
  maxCapacity: number;
  bookedCount: number;
}

export interface ConsultationBooking {
  id: string;
  service: ConsultationServiceType;
  consultantId: string;
  consultantName: string;
  date: string;
  slotLabel: string;
  mode: ConsultationMode;
  fee: number;
  paymentMode: 'Online Gateway' | 'Enquiry Only';
  paymentStatus: 'Paid' | 'Enquiry Pending';
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  birthDetails: {
    birthDate: string;
    birthTime: string;
    birthPlace: string;
    question: string;
    privacyConsent: boolean;
  };
  isCustomRequest?: boolean;
  customNotes?: string;
  status: 'Confirmed' | 'Pending Admin Review' | 'Rescheduled' | 'Completed' | 'Cancelled';
  feedbackRating?: number;
  feedbackComment?: string;
  createdAt: string;
}

export interface ProductOnDemandRequest {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  productTitle: string;
  category: ProductCategory;
  desiredMaterial: string;
  sizeSpec: string;
  quantity: number;
  budgetRange: string;
  referenceImageUrl?: string;
  description: string;
  status: 'Pending Review' | 'Quoted' | 'Approved & In Production' | 'Declined';
  quotedPrice?: number;
  estimatedTimeline?: string;
  adminNotes?: string;
  createdAt: string;
}

export interface CategoryConfig {
  id: ProductCategory;
  label: string;
  description: string;
  subcategories: string[];
  imageKey: ImageKey;
  visible: boolean;
  order: number;
}

export interface HeroConfig {
  badge: string;
  headline: string;
  description: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  show3D: boolean;
  visible: boolean;
}

export interface WhyChooseUsPoint {
  id: string;
  icon: string;
  title: string;
  description: string;
  visible: boolean;
}

export interface WhatsAppConfig {
  enabled: boolean;
  phoneNumber: string;
  defaultMessage: string;
  supportHours: string;
}

export interface NewsletterSubscriber {
  email: string;
  topics: string[];
  consentAccepted: boolean;
  subscribedAt: string;
  status: 'Active' | 'Unsubscribed';
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  visible: boolean;
}

export interface ShippingRule {
  freeShippingThreshold: number;
  northZoneRate: number;
  restOfIndiaRate: number;
  remoteZoneRate: number;
  codCharge: number;
  codMaxOrderValue: number;
}

export interface SeoConfigEntry {
  route: string;
  metaTitle: string;
  metaDescription: string;
  canonicalSlug: string;
}

export interface StudioSettings {
  businessLegalName: string;
  gstin: string;
  defaultGstPercent: number;
  supportEmail: string;
  supportPhone: string;
  shippingSla: string;
  dispatchAddress: string;
  notificationTemplates: {
    orderConfirmSms: string;
    whatsappDispatch: string;
    consultationReminder: string;
  };
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor?: string;
  action: string;
}

export interface PinServiceabilityResult {
  pincode: string;
  serviceable: boolean;
  city: string;
  state: string;
  stateCode: string;
  estimatedDays: number;
  estimatedDateLabel: string;
  shippingFee: number;
  codAvailable: boolean;
  codFee: number;
  courierName: string;
  dispatchSla: string;
  message: string;
}
