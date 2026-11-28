export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'CHF';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  rateFromUSD: number;
  decimals: number;
  country: string;
}

export type WearCategory = 'daytime' | 'overnight' | 'dual' | 'specialty';

export interface ProductAttribute {
  label: string;
  value: string;
}

export interface ProductSizeOption {
  id: string;
  label: string;
  dimensions: string;
  patchCount: number;
  bestFor: string;
}

export interface ProductAIContent {
  headline: string;
  summary: string;
  benefits: string[];
  usageTip: string;
  skinFocus?: string;
  generatedAt: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  category: WearCategory;
  categoryLabel: string;
  basePriceUSD: number; // Always $25 per pack as requested
  patchCountLabel: string;
  thicknessLabel: string;
  wearWindow: string;
  primaryImage: string;
  galleryImages: { src: string; caption: string }[];
  sizes: ProductSizeOption[];
  defaultDescription: string;
  keyHighlights: string[];
  industryAttributes: ProductAttribute[];
  otherAttributes: ProductAttribute[];
}

export interface BundleDeal {
  id: string;
  name: string;
  subtitle: string;
  packCount: number;
  freeBags: number;
  productIds: string[];
  defaultSizeIds: string[];
  includedSummary: string;
  image: string;
  tag: string;
  highlightNote?: string;
  bonusNote?: string;
  discountPercent: number;
  freeShipping: boolean;
}

export interface CartItem {
  id: string;
  kind: 'product' | 'bundle';
  productId?: string;
  bundleId?: string;
  name: string;
  variantLabel: string;
  packCount: number; // 1 = single ($25), 2+ = multi-pack (20% off)
  unitBasePriceUSD: number; // $25 per single pack
  quantity: number;
  image: string;
}

export interface BeforeAfterCase {
  id: string;
  title: string;
  timeframe: string;
  patchUsed: string;
  skinType: string;
  summary: string;
  image: string;
  metric: string;
}

export type ShippingStageKey =
  | 'confirmed'
  | 'packed'
  | 'customs'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered';

export interface ShippingEvent {
  id: string;
  stage: ShippingStageKey;
  title: string;
  location: string;
  timestampISO: string;
  detail: string;
}

export interface TrackedOrder {
  trackingNumber: string;
  createdAtISO: string;
  customerName: string;
  destinationCountry: string;
  currency: CurrencyCode;
  paymentMethod: 'Apple Pay' | 'Google Pay' | 'Link' | 'Stripe' | 'Express Card';
  stripePaymentIntentId?: string;
  subtotalUSD: number;
  bundleSavingsUSD: number;
  blackFridaySavingsUSD: number;
  taxUSD: number; // Always 0 (no auto-calculated regional taxes)
  totalUSD: number;
  totalChargedDisplay: string;
  carrier: string;
  estimatedDelivery: string;
  currentStageIndex: number; // 0..5
  items: {
    name: string;
    variantLabel: string;
    quantity: number;
  }[];
  events: ShippingEvent[];
}

export interface CustomerReview {
  id: string;
  author: string;
  location: string;
  rating: number; // 1..5
  title: string;
  body: string;
  skinType: 'Sensitive' | 'Oily' | 'Combination' | 'Dry / Reactive';
  wearFocus: 'Daytime Under Makeup' | 'Overnight' | 'Day & Night';
  favoriteSize: string;
  verified: boolean;
  helpfulCount: number;
  createdAt: string;
}

