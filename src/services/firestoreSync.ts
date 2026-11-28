import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CartItem,
  CurrencyCode,
  CustomerReview,
  ProductAIContent,
  ShippingStageKey,
  TrackedOrder,
} from '../types';

export type PhotoCategory =
  | 'hero'
  | 'gallery'
  | 'daytime_overnight'
  | 'bundle'
  | 'before_after'
  | 'video_poster'
  | 'customer';

export interface SavedPhotoAsset {
  id: string;
  title: string;
  caption: string;
  url: string;
  category: PhotoCategory;
  sortOrder: number;
  active: boolean;
  ownerId: string;
  createdAtISO?: string;
  updatedAtISO?: string;
}

export interface SavedReturnRequest {
  rmaNumber: string;
  orderNumber: string;
  userId: string;
  email: string;
  reason: string;
  notes: string;
  status: 'submitted' | 'approved' | 'refunded' | 'closed';
  createdAtISO: string;
}

export interface SavedUserAccount {
  userId: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  cartItems: CartItem[];
  updatedAtISO?: string;
}

export const DEFAULT_STOREFRONT_PHOTOS: Omit<SavedPhotoAsset, 'ownerId'>[] = [
  {
    id: 'photo-studio-pouch',
    title: 'Skinfusion Resealable Pouch & Sterile Sleeves',
    caption:
      'Resealable Skinfusion pouch infused with Salicylic Acid & Tea Tree Essence and individually sealed sterile hydrocolloid patch sleeves.',
    url: '/assets/aistudio/3918F10A-5F05-4D4B-845F-CFBABFDC9409_eef5f505.png',
    category: 'hero',
    sortOrder: 0,
    active: true,
  },
  {
    id: 'photo-day-night',
    title: 'Day & Night 24-Hour Hydrocolloid Wear',
    caption:
      'Calibrated for round-the-clock clarity: invisible daytime coverage and pillow-proof overnight fluid absorption.',
    url: '/assets/aistudio/22B01355-0C51-40A7-8919-E17E2F0D932B_4b6192e8.png',
    category: 'daytime_overnight',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'photo-four-sizes',
    title: 'Four Selectable Patch Sizes (XL, L, M, S)',
    caption:
      'On-face fit guide showing XL (14 mm · 36 pcs), L (12 mm · 48 pcs), M (10 mm · 48 pcs), and S (8 mm · 48 pcs).',
    url: '/assets/aistudio/30776E4B-A905-4562-80CB-26DA3FBEDEF9_49f62dbe.png',
    category: 'gallery',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'photo-thin-clear',
    title: 'Thin, Clear Tapered Patch Close-Up',
    caption:
      'Ultra-thin beveled clear edge covers individual blemishes seamlessly on bare skin or under makeup.',
    url: '/assets/aistudio/617CEE91-2828-4109-993A-AEAC233DAA41_91638e1a.png',
    category: 'gallery',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'photo-before-after-macro',
    title: 'Before & After Application — Macro Comparison',
    caption:
      'Bare skin vs. patch applied macro view — Cleanse, Dry, Apply for calm hydrocolloid blemish relief.',
    url: '/assets/aistudio/E6EF7443-5B6E-4258-A894-0CA84D2D8B39_01ab5c84.png',
    category: 'before_after',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'photo-before-after-portrait',
    title: 'Bare Skin vs. Patch Applied — Full Portrait',
    caption:
      'Seamless translucent finish on skin alongside the resealable pouch and hygienic easy-peel patch sheet.',
    url: '/assets/aistudio/8FCA8625-2E14-49ED-8AD4-BB9A48932BC7_2227d0e1.png',
    category: 'before_after',
    sortOrder: 5,
    active: true,
  },
];

const ORDER_STAGE_KEYS: ShippingStageKey[] = [
  'confirmed',
  'packed',
  'customs',
  'in_transit',
  'out_for_delivery',
  'delivered',
];

const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'CHF'];
const VALID_PAYMENT_METHODS: TrackedOrder['paymentMethod'][] = [
  'Apple Pay',
  'Google Pay',
  'Link',
  'Stripe',
  'Express Card',
];
const VALID_SKIN_TYPES: CustomerReview['skinType'][] = [
  'Combination',
  'Sensitive',
  'Oily',
  'Dry / Reactive',
];
const VALID_WEAR_FOCUS: CustomerReview['wearFocus'][] = [
  'Day & Night',
  'Daytime Under Makeup',
  'Overnight',
];
const VALID_PHOTO_CATEGORIES: PhotoCategory[] = [
  'hero',
  'gallery',
  'daytime_overnight',
  'bundle',
  'before_after',
  'video_poster',
  'customer',
];

function timestampToISO(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function timestampToDateLabel(val: unknown): string {
  return timestampToISO(val).split('T')[0];
}

export function sanitizeDocId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

export function isValidPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.length >= 1 &&
    trimmed.length <= 600 &&
    (/^\/assets\/.+/.test(trimmed) || /^https:\/\/.+/.test(trimmed))
  );
}

// ===============================================================
// 1. Storefront Photos Collection (/photos/{photoId})
// ===============================================================

export function subscribePhotos(
  includeInactiveAdmin: boolean,
  onData: (photos: SavedPhotoAsset[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const photosRef = collection(db, 'photos');
  const q = includeInactiveAdmin ? photosRef : query(photosRef, where('active', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list: SavedPhotoAsset[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title ?? ''),
            caption: String(data.caption ?? ''),
            url: String(data.url ?? ''),
            category: (VALID_PHOTO_CATEGORIES.includes(data.category)
              ? data.category
              : 'gallery') as PhotoCategory,
            sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
            active: Boolean(data.active),
            ownerId: String(data.ownerId ?? ''),
            createdAtISO: timestampToISO(data.createdAt),
            updatedAtISO: timestampToISO(data.updatedAt),
          };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (err) => {
      if (onError) {
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, 'photos');
      }
    }
  );
}

export async function seedDefaultPhotosToFirestore(adminUid: string): Promise<number> {
  const batch = writeBatch(db);
  let count = 0;
  for (const photo of DEFAULT_STOREFRONT_PHOTOS) {
    const ref = doc(db, 'photos', photo.id);
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      batch.set(ref, {
        title: photo.title.slice(0, 120),
        caption: photo.caption.slice(0, 400),
        url: photo.url.slice(0, 600),
        category: photo.category,
        sortOrder: photo.sortOrder,
        active: true,
        ownerId: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }
  }
  if (count > 0) {
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'photos');
    }
  }
  return count;
}

export async function savePhotoToFirestore(
  adminUid: string,
  input: {
    id?: string;
    title: string;
    caption: string;
    url: string;
    category: PhotoCategory;
    sortOrder: number;
    active: boolean;
  }
): Promise<string> {
  const cleanTitle = input.title.trim().slice(0, 120);
  const cleanCaption = input.caption.trim().slice(0, 400);
  const cleanUrl = input.url.trim().slice(0, 600);
  if (!cleanTitle || !cleanCaption || !isValidPhotoUrl(cleanUrl)) {
    throw new Error(
      'Photo requires a title, caption, and a valid /assets/... or https://... URL.'
    );
  }
  const photoId = sanitizeDocId(input.id || `photo-${Date.now()}`, 'photo');
  const category = VALID_PHOTO_CATEGORIES.includes(input.category)
    ? input.category
    : 'gallery';
  const sortOrder = Math.max(0, Math.min(999, Math.round(input.sortOrder || 0)));
  const ref = doc(db, 'photos', photoId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: cleanTitle,
        caption: cleanCaption,
        url: cleanUrl,
        category,
        sortOrder,
        active: Boolean(input.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        title: cleanTitle,
        caption: cleanCaption,
        url: cleanUrl,
        category,
        sortOrder,
        active: Boolean(input.active),
        ownerId: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return photoId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `photos/${photoId}`);
  }
}

export async function deletePhotoFromFirestore(photoId: string): Promise<void> {
  const cleanId = sanitizeDocId(photoId, 'photo');
  try {
    await deleteDoc(doc(db, 'photos', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `photos/${cleanId}`);
  }
}

// ===============================================================
// 2. Store Settings & AI Descriptions (/storeSettings/catalog)
// ===============================================================

export function subscribeCatalogAI(
  onData: (aiContent: ProductAIContent | null) => void
): Unsubscribe {
  const ref = doc(db, 'storeSettings', 'catalog');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        headline: String(data.headline ?? ''),
        summary: String(data.summary ?? ''),
        benefits: Array.isArray(data.benefits)
          ? data.benefits.map((b) => String(b)).slice(0, 10)
          : [],
        usageTip: String(data.usageTip ?? ''),
        skinFocus: String(data.skinFocus ?? ''),
        generatedAt: timestampToISO(data.updatedAt),
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, 'storeSettings/catalog');
    }
  );
}

export async function saveCatalogAIToFirestore(
  adminUid: string,
  aiContent: ProductAIContent
): Promise<void> {
  const ref = doc(db, 'storeSettings', 'catalog');
  const cleanBenefits = (aiContent.benefits || [])
    .map((b) => String(b).trim().slice(0, 300))
    .filter(Boolean)
    .slice(0, 10);
  if (cleanBenefits.length === 0) {
    cleanBenefits.push('Medical-grade Korean hydrocolloid fluid absorption');
  }
  const payload = {
    headline: (aiContent.headline || 'Skinfusion Korean Hydrocolloid Patch')
      .trim()
      .slice(0, 200),
    summary: (aiContent.summary || 'Clinical hydrocolloid blemish care.')
      .trim()
      .slice(0, 1200),
    benefits: cleanBenefits,
    usageTip: (aiContent.usageTip || '').trim().slice(0, 500),
    skinFocus: (aiContent.skinFocus || 'All Skin Types').trim().slice(0, 120),
    updatedBy: adminUid,
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storeSettings/catalog');
  }
}

// ===============================================================
// 3. Reviews & Atomic Helpful Votes (/reviews, /reviewVotes)
// ===============================================================

export function subscribeVerifiedReviews(
  onData: (reviews: CustomerReview[]) => void
): Unsubscribe {
  const q = query(collection(db, 'reviews'), where('verified', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list: CustomerReview[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            author: String(data.author ?? ''),
            location: String(data.location ?? 'Worldwide'),
            rating: Math.max(1, Math.min(5, Number(data.rating ?? 5))),
            title: String(data.title ?? ''),
            body: String(data.body ?? ''),
            skinType: (VALID_SKIN_TYPES.includes(data.skinType)
              ? data.skinType
              : 'Combination') as CustomerReview['skinType'],
            wearFocus: (VALID_WEAR_FOCUS.includes(data.wearFocus)
              ? data.wearFocus
              : 'Day & Night') as CustomerReview['wearFocus'],
            favoriteSize: String(data.favoriteSize ?? 'Medium (10 mm · 48)'),
            verified: Boolean(data.verified),
            helpfulCount: Math.max(0, Number(data.helpfulCount ?? 0)),
            createdAt: timestampToDateLabel(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'reviews');
    }
  );
}

export async function createReviewInFirestore(
  userId: string,
  input: {
    author: string;
    location: string;
    rating: number;
    title: string;
    body: string;
    skinType: CustomerReview['skinType'];
    wearFocus: CustomerReview['wearFocus'];
    favoriteSize: string;
  }
): Promise<CustomerReview> {
  const reviewId = sanitizeDocId(`rev-${Date.now()}-${userId.slice(0, 6)}`, 'rev');
  const cleanAuthor = input.author.trim().slice(0, 80);
  const cleanLocation = (input.location.trim() || 'Worldwide').slice(0, 80);
  const cleanTitle = input.title.trim().slice(0, 160);
  const cleanBody = input.body.trim().slice(0, 1500);
  const cleanRating = Math.max(1, Math.min(5, Math.round(input.rating)));
  const cleanSkinType = VALID_SKIN_TYPES.includes(input.skinType)
    ? input.skinType
    : 'Combination';
  const cleanWearFocus = VALID_WEAR_FOCUS.includes(input.wearFocus)
    ? input.wearFocus
    : 'Day & Night';
  const cleanFavSize = (input.favoriteSize.trim() || 'Medium (10 mm · 48)').slice(0, 100);

  if (!cleanAuthor || !cleanTitle || cleanBody.length < 12) {
    throw new Error('Review must include a name, headline, and at least 12 characters.');
  }

  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      authorId: userId,
      author: cleanAuthor,
      location: cleanLocation,
      rating: cleanRating,
      title: cleanTitle,
      body: cleanBody,
      skinType: cleanSkinType,
      wearFocus: cleanWearFocus,
      favoriteSize: cleanFavSize,
      verified: true,
      helpfulCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: reviewId,
      author: cleanAuthor,
      location: cleanLocation,
      rating: cleanRating,
      title: cleanTitle,
      body: cleanBody,
      skinType: cleanSkinType,
      wearFocus: cleanWearFocus,
      favoriteSize: cleanFavSize,
      verified: true,
      helpfulCount: 0,
      createdAt: new Date().toISOString().split('T')[0],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

export function subscribeUserReviewVotes(
  userId: string,
  onData: (votedReviewIds: string[]) => void
): Unsubscribe {
  const q = query(collection(db, 'reviewVotes'), where('userId', '==', userId));
  return onSnapshot(
    q,
    (snap) => {
      const ids = snap.docs
        .map((d) => String(d.data().reviewId ?? ''))
        .filter(Boolean);
      onData(ids);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'reviewVotes');
    }
  );
}

export async function voteReviewHelpfulAtomic(
  userId: string,
  reviewId: string,
  currentHelpfulCount: number
): Promise<void> {
  const cleanReviewId = sanitizeDocId(reviewId, 'rev');
  const voteId = `${cleanReviewId}_${userId}`;
  const reviewRef = doc(db, 'reviews', cleanReviewId);
  const voteRef = doc(db, 'reviewVotes', voteId);

  try {
    const reviewSnap = await getDoc(reviewRef);
    if (!reviewSnap.exists()) {
      // Static baseline review not yet stored in Firestore; skip cloud write gracefully
      return;
    }
    const existingVote = await getDoc(voteRef);
    if (existingVote.exists()) return;

    const latestCount =
      typeof reviewSnap.data().helpfulCount === 'number'
        ? reviewSnap.data().helpfulCount
        : currentHelpfulCount;

    const batch = writeBatch(db);
    batch.set(voteRef, {
      reviewId: cleanReviewId,
      userId,
      createdAt: serverTimestamp(),
    });
    batch.update(reviewRef, {
      helpfulCount: latestCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reviews/${cleanReviewId}`);
  }
}

// ===============================================================
// 4. Private Customer Orders (/orders/{orderId})
// ===============================================================

export function subscribeUserOrders(
  userId: string,
  isBootstrappedAdmin: boolean,
  onData: (orders: TrackedOrder[]) => void
): Unsubscribe {
  const ordersRef = collection(db, 'orders');
  const q = isBootstrappedAdmin
    ? ordersRef
    : query(ordersRef, where('userId', '==', userId));

  return onSnapshot(
    q,
    (snap) => {
      const list: TrackedOrder[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            trackingNumber: String(data.trackingNumber ?? d.id),
            createdAtISO: timestampToISO(data.createdAt),
            customerName: String(data.customerName ?? 'Skinfusion Customer'),
            destinationCountry: String(data.destinationCountry ?? 'United States'),
            currency: (VALID_CURRENCIES.includes(data.currency)
              ? data.currency
              : 'USD') as CurrencyCode,
            paymentMethod: (VALID_PAYMENT_METHODS.includes(data.paymentMethod)
              ? data.paymentMethod
              : 'Stripe') as TrackedOrder['paymentMethod'],
            subtotalUSD: Number(data.subtotalUSD ?? 0),
            bundleSavingsUSD: Number(data.bundleSavingsUSD ?? 0),
            blackFridaySavingsUSD: Number(data.blackFridaySavingsUSD ?? 0),
            taxUSD: 0,
            totalUSD: Number(data.totalUSD ?? 0),
            totalChargedDisplay: String(data.totalChargedDisplay ?? '$0.00'),
            carrier: String(data.carrier ?? 'Skinfusion Global Air Express'),
            estimatedDelivery: String(data.estimatedDelivery ?? '3–5 Business Days'),
            currentStageIndex: Math.max(0, Math.min(5, Number(data.currentStageIndex ?? 0))),
            items: Array.isArray(data.items) ? data.items : [],
            events: Array.isArray(data.events) ? data.events : [],
          };
        })
        .sort((a, b) => b.createdAtISO.localeCompare(a.createdAtISO));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'orders');
    }
  );
}

export async function saveOrderToFirestore(
  userId: string,
  order: TrackedOrder
): Promise<void> {
  const trackingNumber = /^SF-[A-Z0-9\-]+$/.test(order.trackingNumber)
    ? order.trackingNumber.slice(0, 40)
    : `SF-${Date.now()}`;
  const stageIdx = Math.max(0, Math.min(5, Math.round(order.currentStageIndex || 0)));
  const status = ORDER_STAGE_KEYS[stageIdx] ?? 'confirmed';

  const safeItems = (order.items && order.items.length > 0
    ? order.items
    : [{ name: 'Skinfusion Korean Acne Patch', variantLabel: 'Medium (10 mm)', quantity: 1 }]
  )
    .slice(0, 20)
    .map((item) => ({
      name: String(item.name || 'Skinfusion Patch').slice(0, 120),
      variantLabel: String(item.variantLabel || '').slice(0, 120),
      quantity: Math.max(1, Number(item.quantity || 1)),
    }));

  const safeEvents = (order.events && order.events.length > 0
    ? order.events
    : [
        {
          id: 'ev-0',
          stage: 'confirmed' as ShippingStageKey,
          title: 'Order Confirmed',
          location: 'Skinfusion Dedicated Fulfillment Center',
          timestampISO: new Date().toISOString(),
          detail: 'Order received and queued for sterile dispatch.',
        },
      ]
  ).slice(0, 10);

  const ref = doc(db, 'orders', trackingNumber);
  try {
    await setDoc(ref, {
      trackingNumber,
      userId,
      customerName: (order.customerName || 'Skinfusion Customer').trim().slice(0, 120),
      destinationCountry: (order.destinationCountry || 'United States').trim().slice(0, 80),
      currency: VALID_CURRENCIES.includes(order.currency) ? order.currency : 'USD',
      paymentMethod: VALID_PAYMENT_METHODS.includes(order.paymentMethod)
        ? order.paymentMethod
        : 'Stripe',
      subtotalUSD: Math.max(0, Math.min(100000, Number(order.subtotalUSD || 0))),
      bundleSavingsUSD: Math.max(0, Math.min(100000, Number(order.bundleSavingsUSD || 0))),
      blackFridaySavingsUSD: Math.max(
        0,
        Math.min(100000, Number(order.blackFridaySavingsUSD || 0))
      ),
      taxUSD: 0,
      totalUSD: Math.max(0, Math.min(100000, Number(order.totalUSD || 0))),
      totalChargedDisplay: (order.totalChargedDisplay || '$0.00').slice(0, 40),
      carrier: (order.carrier || 'Skinfusion Global Air Express').slice(0, 100),
      estimatedDelivery: (order.estimatedDelivery || '3–5 Business Days').slice(0, 80),
      currentStageIndex: stageIdx,
      status,
      items: safeItems,
      events: safeEvents,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${trackingNumber}`);
  }
}

export async function advanceOrderStageInFirestore(order: TrackedOrder): Promise<void> {
  if (!/^SF-[A-Z0-9\-]+$/.test(order.trackingNumber)) return;
  const ref = doc(db, 'orders', order.trackingNumber);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const existingStage = Number(snap.data().currentStageIndex ?? 0);
    const nextStage = Math.max(0, Math.min(5, Math.round(order.currentStageIndex)));
    if (nextStage !== existingStage + 1) return;
    const status = ORDER_STAGE_KEYS[nextStage] ?? 'delivered';
    await updateDoc(ref, {
      currentStageIndex: nextStage,
      status,
      events: (order.events || []).slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.trackingNumber}`);
  }
}

// ===============================================================
// 5. Private Return Requests (/returns/{returnId})
// ===============================================================

export function subscribeUserReturns(
  userId: string,
  isBootstrappedAdmin: boolean,
  onData: (returns: SavedReturnRequest[]) => void
): Unsubscribe {
  const returnsRef = collection(db, 'returns');
  const q = isBootstrappedAdmin
    ? returnsRef
    : query(returnsRef, where('userId', '==', userId));

  return onSnapshot(
    q,
    (snap) => {
      const list: SavedReturnRequest[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            rmaNumber: String(data.rmaNumber ?? d.id),
            orderNumber: String(data.orderNumber ?? ''),
            userId: String(data.userId ?? ''),
            email: String(data.email ?? ''),
            reason: String(data.reason ?? ''),
            notes: String(data.notes ?? ''),
            status: (data.status || 'submitted') as SavedReturnRequest['status'],
            createdAtISO: timestampToISO(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtISO.localeCompare(a.createdAtISO));
      onData(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'returns');
    }
  );
}

export async function saveReturnToFirestore(
  userId: string,
  input: {
    rmaNumber: string;
    orderNumber: string;
    email: string;
    reason: string;
    notes: string;
  }
): Promise<void> {
  const rmaNumber = /^RMA-[A-Z0-9\-]+$/.test(input.rmaNumber)
    ? input.rmaNumber.slice(0, 40)
    : `RMA-2026-${Math.floor(10000 + Math.random() * 89999)}`;
  const ref = doc(db, 'returns', rmaNumber);

  try {
    await setDoc(ref, {
      rmaNumber,
      orderNumber: input.orderNumber.trim().slice(0, 50),
      userId,
      email: input.email.trim().slice(0, 160),
      reason: input.reason.trim().slice(0, 160),
      notes: input.notes.trim().slice(0, 1000),
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `returns/${rmaNumber}`);
  }
}

// ===============================================================
// 6. Private User Account & Saved Shopping Bag (/users/{uid})
// ===============================================================

export function subscribeUserAccount(
  userId: string,
  onData: (account: SavedUserAccount | null) => void
): Unsubscribe {
  const ref = doc(db, 'users', userId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        userId: String(data.userId ?? userId),
        displayName: String(data.displayName ?? ''),
        email: String(data.email ?? ''),
        currency: (VALID_CURRENCIES.includes(data.currency)
          ? data.currency
          : 'USD') as CurrencyCode,
        cartItems: Array.isArray(data.cartItems) ? (data.cartItems as CartItem[]) : [],
        updatedAtISO: timestampToISO(data.updatedAt),
      });
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `users/${userId}`);
    }
  );
}

export async function saveUserAccountToFirestore(
  userId: string,
  displayName: string,
  email: string,
  currency: CurrencyCode,
  cartItems: CartItem[]
): Promise<void> {
  const ref = doc(db, 'users', userId);
  const safeCurrency = VALID_CURRENCIES.includes(currency) ? currency : 'USD';
  const safeCart = cartItems.slice(0, 20).map((it) => ({
    id: String(it.id).slice(0, 120),
    kind: it.kind === 'bundle' ? 'bundle' : 'product',
    ...(it.productId ? { productId: String(it.productId).slice(0, 80) } : {}),
    ...(it.bundleId ? { bundleId: String(it.bundleId).slice(0, 80) } : {}),
    name: String(it.name).slice(0, 120),
    variantLabel: String(it.variantLabel).slice(0, 140),
    packCount: Math.max(1, Number(it.packCount || 1)),
    unitBasePriceUSD: Math.max(0, Number(it.unitBasePriceUSD || 25)),
    quantity: Math.max(1, Number(it.quantity || 1)),
    image: String(it.image || '').slice(0, 600),
  }));

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: displayName.slice(0, 120),
        email: email.slice(0, 160),
        currency: safeCurrency,
        cartItems: safeCart,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId,
        displayName: displayName.slice(0, 120),
        email: email.slice(0, 160),
        currency: safeCurrency,
        cartItems: safeCart,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
  }
}
