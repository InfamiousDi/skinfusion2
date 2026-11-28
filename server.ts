import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import Stripe from 'stripe';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();

// Server-side Stripe client & canonical currency / pricing constants (never trust client-submitted totals)
const SERVER_UNIT_PACK_PRICE_USD = 25;
const SERVER_BUNDLE_DISCOUNT_RATE = 0.2;
const SERVER_BLACK_FRIDAY_DISCOUNT_RATE = 0.15;

const SERVER_CURRENCIES: Record<
  string,
  { symbol: string; rateFromUSD: number; decimals: number; stripeZeroDecimal: boolean }
> = {
  USD: { symbol: '$', rateFromUSD: 1, decimals: 2, stripeZeroDecimal: false },
  EUR: { symbol: '€', rateFromUSD: 0.92, decimals: 2, stripeZeroDecimal: false },
  GBP: { symbol: '£', rateFromUSD: 0.79, decimals: 2, stripeZeroDecimal: false },
  CAD: { symbol: 'C$', rateFromUSD: 1.39, decimals: 2, stripeZeroDecimal: false },
  AUD: { symbol: 'A$', rateFromUSD: 1.53, decimals: 2, stripeZeroDecimal: false },
  JPY: { symbol: '¥', rateFromUSD: 154, decimals: 0, stripeZeroDecimal: true },
  CHF: { symbol: 'CHF ', rateFromUSD: 0.88, decimals: 2, stripeZeroDecimal: false },
};

const SERVER_SHIPPING_CARRIERS: Record<string, { carrier: string; etaDays: string }> = {
  'United States': { carrier: 'Skinfusion Air Express', etaDays: '2–3 business days' },
  'United Kingdom': { carrier: 'DHL Global Priority', etaDays: '3–4 business days' },
  'Germany / EU': { carrier: 'DHL Express Europe', etaDays: '3–5 business days' },
  Canada: { carrier: 'FedEx Cross-Border', etaDays: '2–4 business days' },
  Australia: { carrier: 'DHL Asia-Pacific Air', etaDays: '4–6 business days' },
  Japan: { carrier: 'Yamato International Express', etaDays: '3–5 business days' },
  Switzerland: { carrier: 'Swiss Post Priority Air', etaDays: '3–4 business days' },
};

function getStripeClient(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) return null;
  return new Stripe(secretKey);
}

function getStripePublishableKey(): string {
  const raw =
    process.env.STRIPE_PUBLISHABLE_KEY?.trim() ||
    process.env.VITE_STRIPE_PUBLISHABLE_KEY?.trim() ||
    '';
  return raw.startsWith('pk_') ? raw : '';
}

interface PendingStripeCheckout {
  customerName: string;
  customerEmail: string;
  destinationCountry: string;
  currency: string;
  subtotalUSD: number;
  bundleSavingsUSD: number;
  blackFridaySavingsUSD: number;
  totalUSD: number;
  totalChargedDisplay: string;
  carrier: string;
  estimatedDelivery: string;
  items: { name: string; variantLabel: string; quantity: number }[];
}

const pendingStripeCheckouts = new Map<string, PendingStripeCheckout>();
const ordersByPaymentIntentId = new Map<string, ServerOrder>();
const webhookConfirmedIntents = new Set<string>();

// Stripe Webhook endpoint MUST receive raw request body before express.json() parses it
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !webhookSecret) {
    res.status(503).json({ error: 'Stripe webhook endpoint is not configured.' });
    return;
  }

  const signature = req.headers['stripe-signature'];
  if (!signature || typeof signature !== 'string') {
    res.status(400).json({ error: 'Missing Stripe signature header.' });
    return;
  }

  try {
    const event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
    if (event.type === 'payment_intent.succeeded') {
      const pi = event.data.object as Stripe.PaymentIntent;
      webhookConfirmedIntents.add(pi.id);
    }
    res.json({ received: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid webhook signature.';
    console.error('Stripe webhook verification failed:', msg);
    res.status(400).json({ error: 'Webhook signature verification failed.' });
  }
});

app.use(express.json({ limit: '2mb' }));

// Initialize Gemini API client strictly on the server side
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface CachedAIDescription {
  headline: string;
  summary: string;
  benefits: string[];
  usageTip: string;
  skinFocus?: string;
  generatedAt: string;
}

const aiDescriptionCache = new Map<string, CachedAIDescription>();

interface ShippingEvent {
  id: string;
  stage: 'confirmed' | 'packed' | 'customs' | 'in_transit' | 'out_for_delivery' | 'delivered';
  title: string;
  location: string;
  timestampISO: string;
  detail: string;
}

interface ServerOrder {
  trackingNumber: string;
  createdAtISO: string;
  customerName: string;
  destinationCountry: string;
  currency: string;
  paymentMethod: 'Apple Pay' | 'Google Pay' | 'Link' | 'Stripe' | 'Express Card';
  stripePaymentIntentId?: string;
  subtotalUSD: number;
  bundleSavingsUSD: number;
  blackFridaySavingsUSD: number;
  taxUSD: number;
  totalUSD: number;
  totalChargedDisplay: string;
  carrier: string;
  estimatedDelivery: string;
  currentStageIndex: number;
  items: { name: string; variantLabel: string; quantity: number }[];
  events: ShippingEvent[];
}

const STAGE_TEMPLATES: {
  stage: ShippingEvent['stage'];
  title: string;
  location: (dest: string) => string;
  detail: (dest: string) => string;
}[] = [
  {
    stage: 'confirmed',
    title: 'Order Confirmed & Payment Verified',
    location: () => 'Skinfusion Dedicated Fulfillment Center',
    detail: () => 'Instant payment settlement completed with Black Friday BOGO + 15% off and Free Shipping. Queued at our dedicated fulfillment center.',
  },
  {
    stage: 'packed',
    title: 'Sterile Batch Inspection & Sealed',
    location: () => 'Skinfusion Dedicated Fulfillment Center — Cleanroom Dispatch',
    detail: () => 'Hydrocolloid pouches inspected, moisture-sealed at our dedicated fulfillment center, and assigned a complimentary tracked express waybill.',
  },
  {
    stage: 'customs',
    title: 'Priority Dispatch & Transit Clearance',
    location: (dest) => `Dedicated Fulfillment Center Gateway → ${dest}`,
    detail: (dest) => `Shipped directly from our dedicated fulfillment center with Free Tracked Shipping; electronic manifest cleared for priority delivery to ${dest}.`,
  },
  {
    stage: 'in_transit',
    title: 'In Transit — Regional Distribution Hub',
    location: (dest) => `${dest} Regional Sort Facility`,
    detail: () => 'Parcel arrived at destination regional hub and scheduled for local courier handoff.',
  },
  {
    stage: 'out_for_delivery',
    title: 'Out for Local Delivery',
    location: (dest) => `${dest} Local Delivery Station`,
    detail: () => 'Courier has scanned parcel onto final-mile vehicle. Live arrival window active.',
  },
  {
    stage: 'delivered',
    title: 'Delivered',
    location: (dest) => `${dest} — Front Door / Secure Mailbox`,
    detail: () => 'Package delivered safely. Thank you for choosing Skinfusion.',
  },
];

// Pre-seeded active sample order so shoppers can inspect live shipping updates immediately
const ordersStore = new Map<string, ServerOrder>();

function seedInitialOrder() {
  const now = Date.now();
  const sample: ServerOrder = {
    trackingNumber: 'SF-2026-84921',
    createdAtISO: new Date(now - 36 * 60 * 60 * 1000).toISOString(),
    customerName: 'Elena Vance',
    destinationCountry: 'United Kingdom',
    currency: 'GBP',
    paymentMethod: 'Apple Pay',
    subtotalUSD: 50,
    bundleSavingsUSD: 10,
    blackFridaySavingsUSD: 6,
    taxUSD: 0,
    totalUSD: 34,
    totalChargedDisplay: '£26.86',
    carrier: 'DHL Global Priority',
    estimatedDelivery: 'Arriving within 24 hours',
    currentStageIndex: 3,
    items: [
      {
        name: 'Day & Night Clear Duo (2-Pack)',
        variantLabel: 'Daytime 8mm/10mm + Overnight 10mm/12mm',
        quantity: 1,
      },
    ],
    events: [0, 1, 2, 3].map((idx) => {
      const tmpl = STAGE_TEMPLATES[idx];
      const offsetHours = (3 - idx) * 10 + 1;
      return {
        id: `evt-seed-${idx}`,
        stage: tmpl.stage,
        title: tmpl.title,
        location: tmpl.location('United Kingdom'),
        timestampISO: new Date(now - offsetHours * 60 * 60 * 1000).toISOString(),
        detail: tmpl.detail('United Kingdom'),
      };
    }),
  };
  ordersStore.set(sample.trackingNumber, sample);
}
seedInitialOrder();

// GET cached AI descriptions
app.get('/api/ai/inventory-descriptions', (_req, res) => {
  const result: Record<string, CachedAIDescription> = {};
  for (const [key, val] of aiDescriptionCache.entries()) {
    result[key] = val;
  }
  res.json({ descriptions: result });
});

// POST generate AI description for a single product (optionally tailored to skin focus)
app.post('/api/ai/product-description', async (req, res) => {
  try {
    const { productId, name, subtitle, wearWindow, sizes, keyIngredients, skinFocus } = req.body ?? {};
    if (!productId || !name) {
      res.status(400).json({ error: 'Missing required product details.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const focusClause = skinFocus && skinFocus !== 'All Skin Types'
      ? `Tailor the tone and skincare benefit emphasis specifically for customers concerned about: ${skinFocus}.`
      : 'Write for a minimalist, clinical skincare audience seeking fast, discreet, non-drying blemish recovery.';

    const prompt = `Create an engaging, trustworthy, clinical-minimalist product description for this authentic Korean hydrocolloid acne patch from Skinfusion (customers choose 1 dedicated size per resealable bag: Extra Large 14mm 36 patches, Large 12mm 48 patches, Medium 10mm 48 patches, or Small 8mm 48 patches; multi-bag bundles let customers mix and match sizes).
Product Name: ${name}
Subtitle: ${subtitle || ''}
Wear Window: ${wearWindow || ''}
Available Sizes: ${Array.isArray(sizes) ? sizes.join(', ') : ''}
Key Ingredients: ${keyIngredients || 'Korean medical-grade hydrocolloid'}
${focusClause}

Keep the headline concise (under 10 words), summary 2 crisp sentences (45-65 words), exactly 3 short concrete benefit bullets (under 14 words each), and 1 practical application tip (under 22 words). Avoid hype clichés or exclamation spam.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            summary: { type: Type.STRING },
            benefits: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            usageTip: { type: Type.STRING },
          },
          required: ['headline', 'summary', 'benefits', 'usageTip'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText);
    const record: CachedAIDescription = {
      headline: parsed.headline,
      summary: parsed.summary,
      benefits: Array.isArray(parsed.benefits) ? parsed.benefits.slice(0, 3) : [],
      usageTip: parsed.usageTip,
      skinFocus: skinFocus || 'All Skin Types',
      generatedAt: new Date().toISOString(),
    };

    const cacheKey = skinFocus && skinFocus !== 'All Skin Types' ? `${productId}::${skinFocus}` : productId;
    aiDescriptionCache.set(cacheKey, record);
    if (!skinFocus || skinFocus === 'All Skin Types') {
      aiDescriptionCache.set(productId, record);
    }

    res.json({ productId, description: record });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate AI product description.';
    console.error('Gemini product description error:', message);
    res.status(500).json({ error: message });
  }
});

// POST batch generate AI descriptions across all inventory listings
app.post('/api/ai/enhance-all', async (req, res) => {
  try {
    const { products } = req.body ?? {};
    if (!Array.isArray(products) || products.length === 0) {
      res.status(400).json({ error: 'Products array is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const catalogLines = products
      .map(
        (p: { id: string; name: string; subtitle: string; wearWindow: string; patchCountLabel: string; mainIngredient: string }) =>
          `- ID: ${p.id} | Name: ${p.name} | Subtitle: ${p.subtitle} | Wear: ${p.wearWindow} | Count: ${p.patchCountLabel} | Ingredient: ${p.mainIngredient}`
      )
      .join('\n');

    const prompt = `You are the senior clinical skincare copywriter for Skinfusion, an authentic Korean acne patch brand (each resealable bag contains 1 customer-chosen size: XL 14mm 36 patches, L 12mm 48 patches, M 10mm 48 patches, or S 8mm 48 patches; multi-bag bundles let shoppers mix and match sizes).
Write engaging, distinct, minimalist product descriptions for every Korean hydrocolloid acne patch in the inventory below.
Each item needs:
- productId (matching the exact ID given)
- headline (5-9 words, refined clinical skincare voice)
- summary (2 clear, engaging sentences highlighting size/wear advantage and visible before-and-after healing)
- benefits (3 concise bullet points, under 12 words each)
- usageTip (1 practical dermatological tip, under 20 words)

Inventory:
${catalogLines}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              productId: { type: Type.STRING },
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
              benefits: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              usageTip: { type: Type.STRING },
            },
            required: ['productId', 'headline', 'summary', 'benefits', 'usageTip'],
          },
        },
      },
    });

    const parsedList = JSON.parse((response.text ?? '[]').trim());
    const nowISO = new Date().toISOString();
    const descriptions: Record<string, CachedAIDescription> = {};

    for (const item of parsedList) {
      if (item && item.productId) {
        const record: CachedAIDescription = {
          headline: item.headline,
          summary: item.summary,
          benefits: Array.isArray(item.benefits) ? item.benefits.slice(0, 3) : [],
          usageTip: item.usageTip,
          skinFocus: 'All Skin Types',
          generatedAt: nowISO,
        };
        aiDescriptionCache.set(item.productId, record);
        descriptions[item.productId] = record;
      }
    }

    res.json({ descriptions });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate AI inventory descriptions.';
    console.error('Gemini batch enhancement error:', message);
    res.status(500).json({ error: message });
  }
});

// Customer Reviews API
interface ServerReview {
  id: string;
  author: string;
  location: string;
  rating: number;
  title: string;
  body: string;
  skinType: 'Sensitive' | 'Oily' | 'Combination' | 'Dry / Reactive';
  wearFocus: 'Daytime Under Makeup' | 'Overnight' | 'Day & Night';
  favoriteSize: string;
  verified: boolean;
  helpfulCount: number;
  createdAt: string;
}

const reviewsStore: ServerReview[] = [
  {
    id: 'rev-1',
    author: 'Hannah K.',
    location: 'Seattle, USA',
    rating: 5,
    title: 'Actually stays invisible under tinted SPF and foundation',
    body: 'I picked the 8mm Small and 10mm Medium bags in my 2-bag bundle and genuinely forget they are on before work. Zero edge lifting even after an 8-hour day, and 48 patches per bag lasts way longer than tiny 24-count packs.',
    skinType: 'Combination',
    wearFocus: 'Daytime Under Makeup',
    favoriteSize: 'Small (8 mm · 48) & Medium (10 mm · 48)',
    verified: true,
    helpfulCount: 34,
    createdAt: '2026-11-18',
  },
  {
    id: 'rev-2',
    author: 'Chloe M.',
    location: 'London, UK',
    rating: 5,
    title: 'Woke up with a completely flat whitehead — zero redness',
    body: 'Put a 12mm Large patch on a painful cheek breakout before bed. By morning the center turned white and the swelling dropped flat without squeezing or flaking. Arrived in London in 3 days with live tracking.',
    skinType: 'Sensitive',
    wearFocus: 'Overnight',
    favoriteSize: 'Large (12 mm · 48)',
    verified: true,
    helpfulCount: 29,
    createdAt: '2026-11-15',
  },
  {
    id: 'rev-3',
    author: 'Daniel R.',
    location: 'Toronto, Canada',
    rating: 5,
    title: 'Choosing my exact bag sizes in the 4-Bag Pack is unbeatable',
    body: 'I love being able to order dedicated 48-count bags of the sizes I actually use most—or grab all 4 sizes (S, M, L, and XL for 180 patches total) in the 4-Bag Complete Pack with 20% bundle + 15% Black Friday savings.',
    skinType: 'Oily',
    wearFocus: 'Day & Night',
    favoriteSize: 'Extra Large (14 mm · 36)',
    verified: true,
    helpfulCount: 22,
    createdAt: '2026-11-11',
  },
  {
    id: 'rev-4',
    author: 'Sophie L.',
    location: 'Berlin, Germany',
    rating: 5,
    title: 'Gentle on reactive skin — Salicylic Acid + Tea Tree calms fast',
    body: 'My skin normally gets dry rings around spot treatments, so I was nervous, but these Korean hydrocolloid patches calm angry spots overnight without leaving dry patches. Easy-peel backing keeps every patch sterile.',
    skinType: 'Sensitive',
    wearFocus: 'Overnight',
    favoriteSize: 'Medium (10 mm · 48)',
    verified: true,
    helpfulCount: 18,
    createdAt: '2026-11-08',
  },
  {
    id: 'rev-5',
    author: 'Yuki T.',
    location: 'Tokyo, Japan',
    rating: 5,
    title: 'Pillow-proof hold and smooth Apple Pay checkout in JPY',
    body: 'Side sleeper here and these never peel onto my pillowcase. Loved that checkout converted cleanly to JPY with Apple Pay and zero surprise tax fees. Ordered the 4-Bag Pack with one bag of each size (S, M, L & XL).',
    skinType: 'Combination',
    wearFocus: 'Overnight',
    favoriteSize: '4-Bag Complete Set (S, M, L & XL)',
    verified: true,
    helpfulCount: 15,
    createdAt: '2026-11-04',
  },
  {
    id: 'rev-6',
    author: 'Liam W.',
    location: 'Sydney, Australia',
    rating: 4,
    title: 'Stops me from picking at chin breakouts completely',
    body: 'The matte finish is super discreet on bare skin and keeps my hands off active blemishes while working. Takes one night on surfaced whiteheads and two nights on deeper spots. Shipping to Sydney took 4 business days.',
    skinType: 'Oily',
    wearFocus: 'Day & Night',
    favoriteSize: 'Large (12 mm)',
    verified: true,
    helpfulCount: 11,
    createdAt: '2026-10-29',
  },
];

app.get('/api/reviews', (_req, res) => {
  res.json({ reviews: reviewsStore });
});

app.post('/api/reviews', (req, res) => {
  const b = req.body ?? {};
  const author = String(b.author || '').trim().slice(0, 60);
  const title = String(b.title || '').trim().slice(0, 120);
  const body = String(b.body || '').trim().slice(0, 800);
  const location = String(b.location || 'Worldwide').trim().slice(0, 60);
  const rating = Math.max(1, Math.min(5, Math.round(Number(b.rating) || 5)));

  if (!author || !title || body.length < 10) {
    res.status(400).json({ error: 'Author, headline, and review body are required.' });
    return;
  }

  const allowedSkinTypes: ServerReview['skinType'][] = ['Sensitive', 'Oily', 'Combination', 'Dry / Reactive'];
  const allowedWear: ServerReview['wearFocus'][] = ['Daytime Under Makeup', 'Overnight', 'Day & Night'];

  const review: ServerReview = {
    id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    author,
    location,
    rating,
    title,
    body,
    skinType: allowedSkinTypes.includes(b.skinType) ? b.skinType : 'Combination',
    wearFocus: allowedWear.includes(b.wearFocus) ? b.wearFocus : 'Day & Night',
    favoriteSize: String(b.favoriteSize || 'All 4 Sizes (8mm–14mm)').slice(0, 50),
    verified: true,
    helpfulCount: 0,
    createdAt: new Date().toISOString().split('T')[0],
  };

  reviewsStore.unshift(review);
  res.status(201).json({ review });
});

app.post('/api/reviews/:id/helpful', (req, res) => {
  const id = String(req.params.id || '').trim();
  const target = reviewsStore.find((r) => r.id === id);
  if (!target) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  target.helpfulCount += 1;
  res.json({ review: target });
});

// Return Requests API (30-Day Return Policy)
interface ServerReturnRequest {
  rmaNumber: string;
  orderNumber: string;
  email: string;
  reason: string;
  notes: string;
  submittedAt: string;
}

const returnRequestsStore: ServerReturnRequest[] = [];

app.post('/api/returns', (req, res) => {
  const b = req.body ?? {};
  const orderNumber = String(b.orderNumber || '').trim().toUpperCase().slice(0, 40);
  const email = String(b.email || '').trim().slice(0, 120);
  const reason = String(b.reason || 'Unopened sealed bag return (30-day window)').trim().slice(0, 140);
  const notes = String(b.notes || '').trim().slice(0, 500);

  if (!orderNumber || !email.includes('@')) {
    res.status(400).json({ error: 'Valid order number and email address are required.' });
    return;
  }

  const returnRequest: ServerReturnRequest = {
    rmaNumber: `RMA-2026-${Math.floor(10000 + Math.random() * 89999)}`,
    orderNumber,
    email,
    reason,
    notes,
    submittedAt: new Date().toISOString().split('T')[0],
  };

  returnRequestsStore.unshift(returnRequest);
  res.status(201).json({ returnRequest });
});

// Orders & Real-time Shipping Tracking API
app.get('/api/orders', (_req, res) => {
  res.json({ orders: Array.from(ordersStore.values()) });
});

app.get('/api/orders/:trackingNumber', (req, res) => {
  const code = req.params.trackingNumber.trim().toUpperCase();
  const order = ordersStore.get(code);
  if (!order) {
    res.status(404).json({ error: `No shipment found for tracking number ${code}.` });
    return;
  }
  res.json({ order });
});

app.post('/api/orders', (_req, res) => {
  res.status(403).json({
    error: 'Direct unverified order creation is disabled. Complete checkout via Stripe Express Checkout or Stripe Payment Element.',
  });
});

// Helper: Authoritative server-side cart pricing computation
function computeServerCartPricing(rawItems: unknown, rawCurrency: unknown) {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 30) {
    return { error: 'Cart must contain between 1 and 30 line items.' as const };
  }

  const currencyCode = String(rawCurrency || 'USD').trim().toUpperCase();
  const currencyCfg = SERVER_CURRENCIES[currencyCode];
  if (!currencyCfg) {
    return { error: 'Unsupported checkout currency.' as const };
  }

  const sanitizedItems: { name: string; variantLabel: string; packCount: number; quantity: number }[] = [];
  let totalUnitPacksInCart = 0;

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      return { error: 'Invalid cart item payload.' as const };
    }
    const item = entry as Record<string, unknown>;
    const packCount = Math.floor(Number(item.packCount));
    const quantity = Math.floor(Number(item.quantity));
    if (
      !Number.isFinite(packCount) ||
      packCount < 1 ||
      packCount > 20 ||
      !Number.isFinite(quantity) ||
      quantity < 1 ||
      quantity > 50
    ) {
      return { error: 'Invalid bag count or quantity in cart.' as const };
    }
    const name = String(item.name || 'Skinfusion Korean Hydrocolloid Acne Patches')
      .trim()
      .slice(0, 120);
    const variantLabel = String(item.variantLabel || 'Selected Size').trim().slice(0, 180);
    sanitizedItems.push({ name, variantLabel, packCount, quantity });
    totalUnitPacksInCart += packCount * quantity;
  }

  let originalSubtotalUSD = 0;
  for (const item of sanitizedItems) {
    originalSubtotalUSD += SERVER_UNIT_PACK_PRICE_USD * item.packCount * item.quantity;
  }

  originalSubtotalUSD = +originalSubtotalUSD.toFixed(2);
  const freeBags = Math.floor(totalUnitPacksInCart / 2);
  const vaultBonusUSD = Math.floor(totalUnitPacksInCart / 6) * 5;
  const bundleSavingsUSD = +(freeBags * SERVER_UNIT_PACK_PRICE_USD + vaultBonusUSD).toFixed(2);
  const afterBundleUSD = +(originalSubtotalUSD - bundleSavingsUSD).toFixed(2);
  const blackFridaySavingsUSD = +(afterBundleUSD * SERVER_BLACK_FRIDAY_DISCOUNT_RATE).toFixed(2);
  const finalTotalUSD = +(afterBundleUSD - blackFridaySavingsUSD).toFixed(2);

  const convertedAmount = finalTotalUSD * currencyCfg.rateFromUSD;
  const amountMinor = currencyCfg.stripeZeroDecimal
    ? Math.max(50, Math.round(convertedAmount))
    : Math.max(50, Math.round(convertedAmount * 100));

  const formattedNumber = convertedAmount.toLocaleString('en-US', {
    minimumFractionDigits: currencyCfg.decimals,
    maximumFractionDigits: currencyCfg.decimals,
  });
  const totalChargedDisplay = `${currencyCfg.symbol}${formattedNumber}`;

  return {
    currencyCode,
    amountMinor,
    originalSubtotalUSD,
    bundleSavingsUSD,
    blackFridaySavingsUSD,
    finalTotalUSD,
    totalChargedDisplay,
    totalUnitPacksInCart,
    items: sanitizedItems.map(({ name, variantLabel, quantity }) => ({
      name,
      variantLabel,
      quantity,
    })),
  };
}

// GET Stripe public client configuration (never exposes secret keys)
app.get('/api/stripe/config', (_req, res) => {
  const hasSecret = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  const publishableKey = getStripePublishableKey();
  const configured = hasSecret && Boolean(publishableKey);
  const mode = publishableKey.startsWith('pk_live_')
    ? 'live'
    : publishableKey.startsWith('pk_test_')
    ? 'test'
    : null;

  res.json({
    configured,
    publishableKey: configured ? publishableKey : null,
    mode,
  });
});

// POST create a server-calculated Stripe PaymentIntent for Skinfusion checkout
app.post('/api/stripe/create-payment-intent', async (req, res) => {
  try {
    const stripe = getStripeClient();
    const publishableKey = getStripePublishableKey();
    if (!stripe || !publishableKey) {
      res.status(503).json({
        error:
          'Stripe is not configured yet. Add STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body ?? {};
    const computed = computeServerCartPricing(body.items, body.currency);
    if ('error' in computed) {
      res.status(400).json({ error: computed.error });
      return;
    }

    const customerName = String(body.customerName || 'Skinfusion Customer').trim().slice(0, 100);
    const customerEmail = String(body.customerEmail || '').trim().slice(0, 120);
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail);
    const destinationCountry = String(body.destinationCountry || 'United States').trim();
    const shippingCfg =
      SERVER_SHIPPING_CARRIERS[destinationCountry] ?? SERVER_SHIPPING_CARRIERS['United States'];

    const paymentIntent = await stripe.paymentIntents.create({
      amount: computed.amountMinor,
      currency: computed.currencyCode.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      receipt_email: emailValid ? customerEmail : undefined,
      description: `Skinfusion Korean Acne Patches (${computed.totalUnitPacksInCart} ${
        computed.totalUnitPacksInCart === 1 ? 'bag' : 'bags'
      })`,
      metadata: {
        brand: 'Skinfusion',
        customerName,
        destinationCountry,
        totalBags: String(computed.totalUnitPacksInCart),
        taxUSD: '0.00',
      },
    });

    pendingStripeCheckouts.set(paymentIntent.id, {
      customerName: customerName || 'Skinfusion Customer',
      customerEmail: emailValid ? customerEmail : '',
      destinationCountry,
      currency: computed.currencyCode,
      subtotalUSD: computed.originalSubtotalUSD,
      bundleSavingsUSD: computed.bundleSavingsUSD,
      blackFridaySavingsUSD: computed.blackFridaySavingsUSD,
      totalUSD: computed.finalTotalUSD,
      totalChargedDisplay: computed.totalChargedDisplay,
      carrier: shippingCfg.carrier,
      estimatedDelivery: shippingCfg.etaDays,
      items: computed.items,
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amountMinor: computed.amountMinor,
      currency: computed.currencyCode,
      totalChargedDisplay: computed.totalChargedDisplay,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to initialize Stripe payment.';
    console.error('Stripe create-payment-intent error:', message);
    res.status(500).json({ error: 'Unable to initialize Stripe payment. Please try again.' });
  }
});

// POST verify succeeded Stripe PaymentIntent directly with Stripe API and issue tracked order
app.post('/api/stripe/confirm-order', async (req, res) => {
  try {
    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({ error: 'Stripe is not configured on the server.' });
      return;
    }

    const paymentIntentId = String(req.body?.paymentIntentId || '').trim();
    if (!/^pi_[A-Za-z0-9_]+$/.test(paymentIntentId)) {
      res.status(400).json({ error: 'Invalid Stripe payment intent reference.' });
      return;
    }

    // Idempotent return if this PaymentIntent already generated a tracked order
    const existing = ordersByPaymentIntentId.get(paymentIntentId);
    if (existing) {
      res.json({ order: existing });
      return;
    }

    const pi = await stripe.paymentIntents.retrieve(paymentIntentId, {
      expand: ['payment_method'],
    });

    if (pi.status !== 'succeeded' && !webhookConfirmedIntents.has(paymentIntentId)) {
      res.status(402).json({
        error: `Payment is not completed yet (status: ${pi.status}).`,
      });
      return;
    }

    const snapshot = pendingStripeCheckouts.get(paymentIntentId);
    const destinationCountry = snapshot?.destinationCountry || pi.metadata?.destinationCountry || 'United States';
    const shippingCfg =
      SERVER_SHIPPING_CARRIERS[destinationCountry] ?? SERVER_SHIPPING_CARRIERS['United States'];

    let resolvedMethod: ServerOrder['paymentMethod'] = 'Stripe';
    let stripeBillingName = '';
    if (pi.payment_method && typeof pi.payment_method === 'object') {
      const pm = pi.payment_method as Stripe.PaymentMethod;
      stripeBillingName = (pm.billing_details?.name || '').trim().slice(0, 100);
      const walletType = pm.card?.wallet?.type;
      if (walletType === 'apple_pay') resolvedMethod = 'Apple Pay';
      else if (walletType === 'google_pay') resolvedMethod = 'Google Pay';
      else if (pm.type === 'link') resolvedMethod = 'Link';
    }
    const stripeShippingName = (pi.shipping?.name || '').trim().slice(0, 100);

    const randomDigits = Math.floor(10000 + Math.random() * 89999);
    const trackingNumber = `SF-2026-${randomDigits}`;
    const nowISO = new Date().toISOString();
    const initialTemplate = STAGE_TEMPLATES[0];

    const newOrder: ServerOrder = {
      trackingNumber,
      createdAtISO: nowISO,
      customerName:
        stripeShippingName ||
        stripeBillingName ||
        snapshot?.customerName ||
        pi.metadata?.customerName ||
        'Skinfusion Customer',
      destinationCountry,
      currency: snapshot?.currency || pi.currency.toUpperCase(),
      paymentMethod: resolvedMethod,
      stripePaymentIntentId: paymentIntentId,
      subtotalUSD: snapshot?.subtotalUSD ?? 0,
      bundleSavingsUSD: snapshot?.bundleSavingsUSD ?? 0,
      blackFridaySavingsUSD: snapshot?.blackFridaySavingsUSD ?? 0,
      taxUSD: 0,
      totalUSD: snapshot?.totalUSD ?? 0,
      totalChargedDisplay:
        snapshot?.totalChargedDisplay ||
        (() => {
          const curCode = pi.currency.toUpperCase();
          const curCfg = SERVER_CURRENCIES[curCode];
          const major = curCfg?.stripeZeroDecimal ? pi.amount : pi.amount / 100;
          return `${curCfg?.symbol ?? ''}${major.toFixed(curCfg?.decimals ?? 2)}${
            curCfg ? '' : ` ${curCode}`
          }`;
        })(),
      carrier: snapshot?.carrier || shippingCfg.carrier,
      estimatedDelivery: snapshot?.estimatedDelivery || shippingCfg.etaDays,
      currentStageIndex: 0,
      items: snapshot?.items ?? [
        {
          name: 'Skinfusion Korean Hydrocolloid Acne Patches',
          variantLabel: 'Verified Stripe Order',
          quantity: 1,
        },
      ],
      events: [
        {
          id: `evt-${Date.now()}-0`,
          stage: initialTemplate.stage,
          title: 'Stripe Payment Confirmed & Verified',
          location: initialTemplate.location(destinationCountry),
          timestampISO: nowISO,
          detail: `Verified Stripe settlement (${paymentIntentId}) with Black Friday BOGO + 15% Off, Free Shipping from our dedicated fulfillment center, and $0.00 auto-tax.`,
        },
      ],
    };

    ordersStore.set(trackingNumber, newOrder);
    ordersByPaymentIntentId.set(paymentIntentId, newOrder);
    pendingStripeCheckouts.delete(paymentIntentId);

    res.status(201).json({ order: newOrder });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to verify Stripe order.';
    console.error('Stripe confirm-order error:', message);
    res.status(500).json({ error: 'Unable to verify Stripe payment status. Please contact support.' });
  }
});

// Advance a shipment to the next live carrier scan milestone
app.post('/api/orders/:trackingNumber/advance', (req, res) => {
  const code = req.params.trackingNumber.trim().toUpperCase();
  const order = ordersStore.get(code);
  if (!order) {
    res.status(404).json({ error: `No shipment found for ${code}.` });
    return;
  }

  if (order.currentStageIndex < STAGE_TEMPLATES.length - 1) {
    const nextIdx = order.currentStageIndex + 1;
    const tmpl = STAGE_TEMPLATES[nextIdx];
    order.currentStageIndex = nextIdx;
    order.events.push({
      id: `evt-${Date.now()}-${nextIdx}`,
      stage: tmpl.stage,
      title: tmpl.title,
      location: tmpl.location(order.destinationCountry),
      timestampISO: new Date().toISOString(),
      detail: tmpl.detail(order.destinationCountry),
    });
    if (nextIdx === STAGE_TEMPLATES.length - 1) {
      order.estimatedDelivery = 'Delivered';
    } else if (nextIdx === STAGE_TEMPLATES.length - 2) {
      order.estimatedDelivery = 'Arriving today by 6:00 PM';
    }
  }

  res.json({ order });
});

const VITE_CLIENT_NO_WS_SHIM = `
const sheetsMap = new Map();
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function injectQuery(url, queryToInject) {
  if (!url.startsWith(".") && !url.startsWith("/")) return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + hash;
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export class ErrorOverlay extends HTMLElement {}
`;

function resolvePublicBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`.replace(/\/+$/, '');
}

// Worldwide SEO: robots.txt
app.get('/robots.txt', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const content = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
  res.type('text/plain; charset=utf-8').send(content);
});

// Worldwide SEO: International hreflang & image XML Sitemap
app.get('/sitemap.xml', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const lastmod = new Date().toISOString().split('T')[0];
  const hreflangs = [
    { lang: 'x-default', query: '' },
    { lang: 'en', query: '' },
    { lang: 'en-US', query: '?currency=USD' },
    { lang: 'en-GB', query: '?currency=GBP' },
    { lang: 'en-CA', query: '?currency=CAD' },
    { lang: 'en-AU', query: '?currency=AUD' },
    { lang: 'de-DE', query: '?currency=EUR' },
    { lang: 'fr-FR', query: '?currency=EUR' },
    { lang: 'ja-JP', query: '?currency=JPY' },
    { lang: 'de-CH', query: '?currency=CHF' },
    { lang: 'ko-KR', query: '?currency=USD' },
  ];

  const images = [
    {
      path: '/assets/aistudio/3918F10A-5F05-4D4B-845F-CFBABFDC9409_eef5f505.png',
      title: 'Skinfusion Korean Hydrocolloid Acne Patches — Resealable Pouch & Sterile Patch Sleeves',
    },
    {
      path: '/assets/aistudio/22B01355-0C51-40A7-8919-E17E2F0D932B_4b6192e8.png',
      title: 'Skinfusion Day & Night Korean Hydrocolloid Acne Patches with Salicylic Acid & Tea Essence',
    },
    {
      path: '/assets/aistudio/30776E4B-A905-4562-80CB-26DA3FBEDEF9_49f62dbe.png',
      title: 'Skinfusion Four Patch Sizes — XL 14mm (36 pcs), L 12mm (48 pcs), M 10mm (48 pcs), S 8mm (48 pcs)',
    },
    {
      path: '/assets/aistudio/617CEE91-2828-4109-993A-AEAC233DAA41_91638e1a.png',
      title: 'Skinfusion Thin, Clear Hydrocolloid Patches — Covers Individual Blemishes',
    },
    {
      path: '/assets/aistudio/E6EF7443-5B6E-4258-A894-0CA84D2D8B39_01ab5c84.png',
      title: 'Skinfusion Before & After Application — Cleanse, Dry, Apply',
    },
    {
      path: '/assets/aistudio/8FCA8625-2E14-49ED-8AD4-BB9A48932BC7_2227d0e1.png',
      title: 'Skinfusion Bare Skin vs. Patch Applied Seamless Translucent Finish',
    },
  ];

  const alternateLinksXml = hreflangs
    .map(
      (item) =>
        `    <xhtml:link rel="alternate" hreflang="${item.lang}" href="${baseUrl}/${item.query}" />`
    )
    .join('\n');

  const imagesXml = images
    .map(
      (img) =>
        `    <image:image>\n      <image:loc>${baseUrl}${img.path}</image:loc>\n      <image:title>${img.title}</image:title>\n    </image:image>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
${alternateLinksXml}
${imagesXml}
  </url>
</urlset>
`;
  res.type('application/xml; charset=utf-8').send(xml);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Prevent Vite 8's default /@vite/client from attempting dead WebSocket connections when HMR is disabled
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(VITE_CLIENT_NO_WS_SHIM);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Skinfusion server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
