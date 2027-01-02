export type GenderCategory = string;

export type ScentFamily =
  | "Oud & Woody"
  | "Floral & Rose"
  | "Amber & Spicy"
  | "Fresh & Aquatic"
  | "Musk & Oriental";

export interface ProductVariant {
  id: string;
  productId: string;
  mlSize: string;
  price: number;
  mrp?: number;
  stock: number;
  sku: string;
  lowStockThreshold: number;
  weightGrams?: number | null;
  lengthCm?: number | null;
  breadthCm?: number | null;
  heightCm?: number | null;
}

export interface CategoryConfigItem {
  slug: string;
  label: string;
  subtitle?: string;
  imageUrl: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: GenderCategory;
  tags?: GenderCategory[]; // Cross-collection matching (e.g. Oud + Men, Attar + Unisex)
  scentFamily: ScentFamily;
  concentration: string;
  badge?: "BESTSELLER" | "NEW" | "PURE OUD" | "PURE OIL" | "LIMITED";
  rating: number;
  reviewCount: number;
  description: string;
  story: string;
  images: string[];
  topNotes: string[];
  heartNotes: string[];
  baseNotes: string[];
  longevity: string;
  sillage: string;
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  isSingleVariant?: boolean;
  isDiscoverySet?: boolean;
  showFreeDelivery?: boolean;
  showOnWebsite?: boolean;
  variants: ProductVariant[];
}

export interface Address {
  id: string;
  label: "Home" | "Office" | "Boutique" | "Other";
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  dobSet: boolean;
  joinedAt: string;
  addresses: Address[];
  onlineOrdersCount: number;
  offlineBillsCount: number;
  totalSpend: number;
  lastVisit: string;
  discoveryRewardUnlocked?: boolean;
  discoveryRewardRedeemed?: boolean;
  discoveryRewardUnlockedAt?: string | null;
  discoveryRewardExpiresAt?: string | null;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  productName: string;
  brand: string;
  image: string;
  mlSize: string;
  sku: string;
  qty: number;
  unitPrice: number;
}

export type OnlineOrderStatus =
  | "PLACED"
  | "CONFIRMED"
  | "PACKED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus = "PAID" | "PENDING" | "FAILED" | "REFUNDED";

export interface OrderTimelineStep {
  status: OnlineOrderStatus;
  label: string;
  timestamp?: string;
  note?: string;
  completed: boolean;
}

export interface TrackingCheckpoint {
  date: string;
  status: string;
  activity: string;
  location: string;
}

export interface OnlineOrder {
  id: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  discoveryDiscount?: number;
  couponCode?: string;
  deliveryCharge: number;
  total: number;
  paymentStatus: PaymentStatus;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  orderStatus: OnlineOrderStatus;
  address: Address;
  createdAt: string;
  timeline: OrderTimelineStep[];
  isIncompleteAttempt?: boolean;
  attemptStatus?: "STARTED" | "INCOMPLETE" | "FAILED";
  failureReason?: string;
  shippingProvider?: string | null;
  shipprimeOrderId?: number | null;
  awbCode?: string | null;
  courierName?: string | null;
  shipprimeStatus?: string | null;
  shipprimeZone?: string | null;
  estimatedDelivery?: string | null;
  trackingUrl?: string | null;
  trackingEvents?: TrackingCheckpoint[];
}

export type OfflinePaymentMode = "CASH" | "UPI" | "CARD";

export interface OfflineBill {
  id: string;
  billNo: string;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMode: OfflinePaymentMode;
  createdBy: string;
  createdById: string;
  status: "ACTIVE" | "CANCELLED";
  createdAt: string;
  syncStatus: "SYNCED" | "PENDING";
  idempotencyKey?: string;
}

export type StockReason =
  | "ONLINE_SALE"
  | "OFFLINE_SALE"
  | "MANUAL_ADJUST"
  | "CANCEL_RETURN";

export interface StockLedgerEntry {
  id: string;
  variantId: string;
  productName: string;
  mlSize: string;
  sku: string;
  change: number;
  balanceAfter: number;
  reason: StockReason;
  refId: string;
  userName: string;
  note?: string;
  timestamp: string;
}

export interface BannerAd {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  link: string;
  image: string;
  theme: "dark" | "light";
  position: "HERO" | "MID_PROMO";
  startDate: string;
  endDate: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: "PERCENT" | "FLAT";
  value: number;
  minOrder: number;
  usageCount: number;
  expiryDate: string;
  isActive: boolean;
  applicableCategories?: string[];
  applicableProductIds?: string[];
}

export interface StaffUser {
  id: string;
  name: string;
  username: string;
  phone: string;
  role: "OWNER" | "HELPER";
  isActive: boolean;
  billsCount: number;
  revenueHandled: number;
  lastActive: string;
}

export interface ShopSettings {
  shopName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  gstin: string;
  invoiceFooter: string;
  deliveryCharge: number;
  freeDeliveryAbove: number;
  lowStockDefault: number;
  helperCanDiscount: boolean;
  shipprimeLiveRatesEnabled?: boolean;
  shipprimeAutoCreateOrder?: boolean;
  shipprimeAutoPack?: boolean;
  shipprimePreferredTpls?: string[];
  shipprimePickupPincode?: string;
  shipprimeDefaultWeightGrams?: number;
  shipprimeDefaultLengthCm?: number;
  shipprimeDefaultBreadthCm?: number;
  shipprimeDefaultHeightCm?: number;
  codEnabled?: boolean;
  prepaidDiscountType?: "PERCENT" | "FLAT";
  prepaidDiscountPercent?: number;
  prepaidDiscountFlat?: number;
  codExtraCharge?: number;
  codAdvanceAmount?: number;
  categoryConfig?: CategoryConfigItem[];
  promoVideoUrl?: string | null;
  promoVideoTitle?: string;
  promoVideoSubtitle?: string;
  promoVideoLink?: string;
  discoveryRewardEnabled?: boolean;
  discoveryRewardType?: "FLAT" | "PERCENT";
  discoveryRewardValue?: number;
  topNoteOptions?: string[];
}

export interface ProductReview {
  id: string;
  productId: string | null;
  productName: string;
  customerId?: string | null;
  orderId?: string | null;
  orderNo?: string | null;
  reviewerName: string;
  rating: number;
  comment: string;
  showOnProduct: boolean;
  showOnHome: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string;
}
