import {
  BeforeAfterCase,
  BundleDeal,
  CurrencyConfig,
  Product,
} from '../types';

export const UNIT_PACK_PRICE_USD = 25;
export const BUNDLE_DISCOUNT_RATE = 0.20;
export const BLACK_FRIDAY_DISCOUNT_RATE = 0.15;

export const PHOTOS = {
  studioPouch: '/assets/aistudio/3918F10A-5F05-4D4B-845F-CFBABFDC9409_eef5f505.png',
  dayNight: '/assets/aistudio/22B01355-0C51-40A7-8919-E17E2F0D932B_4b6192e8.png',
  fourSizes: '/assets/aistudio/30776E4B-A905-4562-80CB-26DA3FBEDEF9_49f62dbe.png',
  thinClear: '/assets/aistudio/617CEE91-2828-4109-993A-AEAC233DAA41_91638e1a.png',
  beforeAfterMacro: '/assets/aistudio/E6EF7443-5B6E-4258-A894-0CA84D2D8B39_01ab5c84.png',
  beforeAfterPortrait: '/assets/aistudio/8FCA8625-2E14-49ED-8AD4-BB9A48932BC7_2227d0e1.png',
} as const;

export interface BagSizeOption {
  id: string;
  size: string;
  shortCode: 'XL' | 'L' | 'M' | 'S';
  diameter: string;
  quantity: number;
  bestFor: string;
}

export const BAG_SIZE_OPTIONS: BagSizeOption[] = [
  {
    id: 'xl-14mm',
    size: 'Extra Large (XL)',
    shortCode: 'XL',
    diameter: '14 mm',
    quantity: 36,
    bestFor: 'Larger overnight blemishes & clustered spots',
  },
  {
    id: 'l-12mm',
    size: 'Large (L)',
    shortCode: 'L',
    diameter: '12 mm',
    quantity: 48,
    bestFor: 'Active whiteheads & stubborn inflamed spots',
  },
  {
    id: 'm-10mm',
    size: 'Medium (M)',
    shortCode: 'M',
    diameter: '10 mm',
    quantity: 48,
    bestFor: 'Everyday cheek, chin & jawline breakouts',
  },
  {
    id: 's-8mm',
    size: 'Small (S)',
    shortCode: 'S',
    diameter: '8 mm',
    quantity: 48,
    bestFor: 'Early-stage spots & discreet daytime wear',
  },
];

export const CURRENCIES: CurrencyConfig[] = [
  { code: 'USD', symbol: '$', label: 'USD ($)', rateFromUSD: 1, decimals: 2, country: 'United States' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)', rateFromUSD: 0.92, decimals: 2, country: 'European Union' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)', rateFromUSD: 0.79, decimals: 2, country: 'United Kingdom' },
  { code: 'CAD', symbol: 'C$', label: 'CAD (C$)', rateFromUSD: 1.39, decimals: 2, country: 'Canada' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)', rateFromUSD: 1.53, decimals: 2, country: 'Australia' },
  { code: 'JPY', symbol: '¥', label: 'JPY (¥)', rateFromUSD: 154, decimals: 0, country: 'Japan' },
  { code: 'CHF', symbol: 'CHF ', label: 'CHF', rateFromUSD: 0.88, decimals: 2, country: 'Switzerland' },
];

export const SHIPPING_DESTINATIONS = [
  { country: 'United States', carrier: 'Skinfusion Air Express', etaDays: '2–3 business days', currency: 'USD' as const },
  { country: 'United Kingdom', carrier: 'DHL Global Priority', etaDays: '3–4 business days', currency: 'GBP' as const },
  { country: 'Germany / EU', carrier: 'DHL Express Europe', etaDays: '3–5 business days', currency: 'EUR' as const },
  { country: 'Canada', carrier: 'FedEx Cross-Border', etaDays: '2–4 business days', currency: 'CAD' as const },
  { country: 'Australia', carrier: 'DHL Asia-Pacific Air', etaDays: '4–6 business days', currency: 'AUD' as const },
  { country: 'Japan', carrier: 'Yamato International Express', etaDays: '3–5 business days', currency: 'JPY' as const },
  { country: 'Switzerland', carrier: 'Swiss Post Priority Air', etaDays: '3–4 business days', currency: 'CHF' as const },
];

export const FLAGSHIP_PRODUCT: Product = {
  id: 'skinfusion-korean-acne-patch',
  sku: 'SF-KR-PATCH',
  name: 'Korean Hydrocolloid Acne Patches',
  subtitle:
    'Salicylic Acid & Tea Tree Essence spot patches engineered for invisible daytime wear and calm overnight recovery.',
  category: 'dual',
  categoryLabel: 'Day & Night Korean Hydrocolloid',
  basePriceUSD: UNIT_PACK_PRICE_USD,
  patchCountLabel: '36–48 Patches / Bag (4 Size Options)',
  thicknessLabel: '0.18mm Tapered Clear',
  wearWindow: 'Day & Night (6–12 hrs)',
  primaryImage: PHOTOS.studioPouch,
  galleryImages: [
    {
      src: PHOTOS.studioPouch,
      caption:
        'Resealable Skinfusion pouch with Salicylic Acid & Tea Tree Essence and individually sealed sterile hydrocolloid patch sleeves.',
    },
    {
      src: PHOTOS.dayNight,
      caption:
        'Calibrated for 24-hour wear: invisible matte protection during the day and pillow-proof fluid absorption overnight.',
    },
    {
      src: PHOTOS.fourSizes,
      caption:
        'Four selectable single-size bag options: XL (14 mm · 36 pcs), L (12 mm · 48 pcs), M (10 mm · 48 pcs), and S (8 mm · 48 pcs).',
    },
    {
      src: PHOTOS.thinClear,
      caption:
        'Ultra-thin, clear beveled edges sit flush on bare skin or under makeup while isolating individual blemishes.',
    },
    {
      src: PHOTOS.beforeAfterMacro,
      caption:
        'Bare skin vs. patch applied macro comparison — Cleanse, Dry, Apply for smooth, non-drying blemish relief.',
    },
    {
      src: PHOTOS.beforeAfterPortrait,
      caption:
        'Seamless translucent finish on skin paired with the travel-ready resealable pouch and hygienic easy-peel sheet.',
    },
  ],
  sizes: BAG_SIZE_OPTIONS.map((opt) => ({
    id: opt.id,
    label: `${opt.size} · ${opt.diameter}`,
    dimensions: opt.diameter,
    patchCount: opt.quantity,
    bestFor: opt.bestFor,
  })),
  defaultDescription:
    'Clinical-grade Korean hydrocolloid patches infused with Salicylic Acid and calming Tea Tree Essence. Each resealable pouch contains one dedicated diameter—Extra Large (14mm · 36), Large (12mm · 48), Medium (10mm · 48), or Small (8mm · 48)—delivering seamless daytime coverage and gentle overnight fluid absorption.',
  keyHighlights: [
    'Four selectable bag sizes: XL (14mm · 36), L (12mm · 48), M (10mm · 48), or S (8mm · 48)',
    'Infused with Salicylic Acid & Tea Tree Essence for calm, non-drying absorption',
    'Ultra-thin clear beveled edge sits flat on bare skin or under sunscreen and makeup',
    'Free Shipping on every order, shipped directly from our dedicated fulfillment centers',
  ],
  industryAttributes: [
    { label: 'Main Ingredient', value: 'Medical-Grade Hydrocolloid, Salicylic Acid, Tea Tree Essence' },
    { label: 'Skin Type', value: 'All Skin Types (Sensitive & Oily Safe)' },
    { label: 'Selectable Bag Sizes', value: 'XL 14mm (36 pcs) | L 12mm (48 pcs) | M 10mm (48 pcs) | S 8mm (48 pcs)' },
    { label: 'Wear Window', value: 'Day & Night (6–12 Hours Continuous Seal)' },
  ],
  otherAttributes: [
    { label: 'Formulation', value: 'Cruelty-Free, Non-Drying, Paraben-Free, Latex-Free' },
    { label: 'Finish', value: 'Thin, Clear Tapered Matte Edge' },
    { label: 'Packaging', value: 'Sterile Resealable Foil Pouch with Easy-Peel Sheets' },
    { label: 'Fulfillment', value: 'Free Shipping from Dedicated Fulfillment Centers' },
  ],
};

export const PRODUCTS: Product[] = [FLAGSHIP_PRODUCT];

export const BUNDLES: BundleDeal[] = [
  {
    id: 'single-bag',
    name: 'Single Bag',
    subtitle: '1 Bag · 36–48 Patches · Free Shipping',
    packCount: 1,
    freeBags: 0,
    productIds: ['skinfusion-korean-acne-patch'],
    defaultSizeIds: ['m-10mm'],
    includedSummary:
      'Choose 1 dedicated size pouch—XL (14mm · 36), L (12mm · 48), M (10mm · 48), or S (8mm · 48). Includes automatic 15% off (BF15) and Free Shipping.',
    image: PHOTOS.studioPouch,
    tag: 'Starter Supply · 15% Off',
    highlightNote: 'Free Shipping Included',
    discountPercent: 15,
    freeShipping: true,
  },
  {
    id: 'bogo-duo',
    name: 'Buy 1, Get 1 Free',
    subtitle: '2 Bags · 1 Bag Free + 15% Off · Free Shipping',
    packCount: 2,
    freeBags: 1,
    productIds: ['skinfusion-korean-acne-patch', 'skinfusion-korean-acne-patch'],
    defaultSizeIds: ['m-10mm', 'l-12mm'],
    includedSummary:
      'Pay for 1 bag and receive your 2nd customizable bag free, stacked with 15% off (BF15). Pairs Medium (10mm · 48) and Large (12mm · 48) by default.',
    image: PHOTOS.dayNight,
    tag: 'Most Popular · BOGO',
    highlightNote: 'Most Popular · Buy 1 Get 1 Free',
    discountPercent: 58,
    freeShipping: true,
  },
  {
    id: 'ritual-quad',
    name: 'Buy 2, Get 2 Free',
    subtitle: '4 Bags · 2 Bags Free + 15% Off · All 4 Sizes (180 Patches)',
    packCount: 4,
    freeBags: 2,
    productIds: [
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
    ],
    defaultSizeIds: ['s-8mm', 'm-10mm', 'l-12mm', 'xl-14mm'],
    includedSummary:
      'Pay for 2 bags and receive 4 customizable bags—pre-selected with all four sizes (S, M, L & XL = 180 patches) or mix any sizes you prefer.',
    image: PHOTOS.fourSizes,
    tag: 'Complete 4-Size Set',
    highlightNote: 'Best Value · Complete 4-Size Set',
    discountPercent: 58,
    freeShipping: true,
  },
  {
    id: 'glow-vault-six',
    name: 'The Clear Skin Vault · Buy 3, Get 3 Free',
    subtitle: '6 Bags · 3 Bags Free + Extra Vault Savings + 15% Off',
    packCount: 6,
    freeBags: 3,
    productIds: [
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
      'skinfusion-korean-acne-patch',
    ],
    defaultSizeIds: ['s-8mm', 'm-10mm', 'm-10mm', 'l-12mm', 'l-12mm', 'xl-14mm'],
    includedSummary:
      'Our lowest per-bag price ($9.92/bag). Customize all 6 resealable bags for continuous day-and-night clarity with Free Shipping.',
    image: PHOTOS.thinClear,
    tag: 'Lowest Per-Bag Price',
    highlightNote: 'Lowest Per-Bag Price · 60% Off',
    bonusNote: 'Includes Extra $5 Vault Savings + Free Shipping',
    discountPercent: 60,
    freeShipping: true,
  },
];

export const BEFORE_AFTER_CASES: BeforeAfterCase[] = [
  {
    id: 'case-macro-application',
    title: 'Before & After Application',
    timeframe: 'Cleanse · Dry · Apply',
    patchUsed: 'Large (12 mm) & Medium (10 mm)',
    skinType: 'Active Surface Blemishes',
    summary:
      'Ultra-thin Korean hydrocolloid seals active blemishes immediately upon application, softening redness and drawing out impurities cleanly without squeezing.',
    image: PHOTOS.beforeAfterMacro,
    metric: 'Macro Comparison · Zero Dryness',
  },
  {
    id: 'case-seamless-finish',
    title: 'Bare Skin vs. Patch Applied',
    timeframe: 'Daytime Translucent Blend',
    patchUsed: 'Small (8 mm) & Medium (10 mm)',
    skinType: 'Sensitive & Combination Skin',
    summary:
      'Tapered clear hydrocolloid blends naturally across bare skin or under SPF and makeup, shielding spots from touching and bacteria all day.',
    image: PHOTOS.beforeAfterPortrait,
    metric: '0.18mm Clear Matte Edge',
  },
];
