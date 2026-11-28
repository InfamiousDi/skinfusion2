/**
 * Phase 0 Security TDD Suite — Skinfusion Firestore Security Rules
 *
 * Verifies that all 12 "Dirty Dozen" adversarial payloads return PERMISSION_DENIED
 * against firestore.rules when run with the Firebase Rules Unit Testing Emulator.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  actor: {
    uid: string | null;
    email?: string;
    email_verified?: boolean;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 'P1',
    name: 'Unauthenticated photo injection must be denied',
    actor: { uid: null },
    operation: 'create',
    path: 'photos/evil-photo',
    payload: {
      title: 'Hack',
      caption: 'Hack',
      url: 'https://evil.example/hack.jpg',
      category: 'hero',
      sortOrder: 0,
      active: true,
      ownerId: 'anon',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P2',
    name: 'Non-admin storefront photo write must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'create',
    path: 'photos/hero-override',
    payload: {
      title: 'Override',
      caption: 'Unauthorized hero image',
      url: 'https://evil.example/hero.jpg',
      category: 'hero',
      sortOrder: 0,
      active: true,
      ownerId: 'uid-alice',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P3',
    name: 'Raw base64 data URI injection in photo URL must be denied',
    actor: { uid: 'uid-admin', email: 't.def4real@gmail.com', email_verified: true },
    operation: 'create',
    path: 'photos/blob-photo',
    payload: {
      title: 'Inline Blob',
      caption: 'Forbidden inline base64 blob',
      url: 'data:image/png;base64,iVBORw0KGgo=',
      category: 'gallery',
      sortOrder: 1,
      active: true,
      ownerId: 'uid-admin',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P4',
    name: 'Shadow ghost field on review creation must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'create',
    path: 'reviews/rev-ghost',
    payload: {
      authorId: 'uid-alice',
      author: 'Alice',
      location: 'Seattle, USA',
      rating: 5,
      title: 'Great patch',
      body: 'Loved wearing these overnight and under makeup.',
      skinType: 'Sensitive',
      wearFocus: 'Day & Night',
      favoriteSize: 'Medium (10 mm · 48)',
      verified: true,
      helpfulCount: 0,
      isFeaturedAdmin: true,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P5',
    name: 'Identity spoofing on order creation must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'create',
    path: 'orders/SF-2026-99999',
    payload: {
      trackingNumber: 'SF-2026-99999',
      userId: 'uid-bob',
      customerName: 'Bob',
      destinationCountry: 'United States',
      currency: 'USD',
      paymentMethod: 'Stripe',
      subtotalUSD: 25,
      bundleSavingsUSD: 0,
      blackFridaySavingsUSD: 3.75,
      taxUSD: 0,
      totalUSD: 21.25,
      totalChargedDisplay: '$21.25',
      carrier: 'Skinfusion Air Express',
      estimatedDelivery: '2–3 business days',
      currentStageIndex: 0,
      status: 'confirmed',
      items: [{ name: 'Skinfusion', variantLabel: 'M 10mm', quantity: 1 }],
      events: [{ id: 'e1', stage: 'confirmed', title: 'Confirmed', location: 'Asia', timestampISO: '2026-11-28T00:00:00Z', detail: 'ok' }],
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P6',
    name: 'Cross-user PII read on another user return request must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'get',
    path: 'returns/RMA-2026-BOB01',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P7',
    name: 'Unverified email spoofing as admin email must be denied',
    actor: { uid: 'uid-spoof', email: 't.def4real@gmail.com', email_verified: false },
    operation: 'create',
    path: 'storeSettings/catalog',
    payload: {
      headline: 'Spoofed',
      summary: 'Spoofed catalog summary',
      benefits: ['Fake'],
      usageTip: '',
      skinFocus: 'All',
      updatedBy: 'uid-spoof',
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P8',
    name: 'Terminal delivered order state tampering by non-admin must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'update',
    path: 'orders/SF-2026-DELIVERED',
    payload: {
      currentStageIndex: 2,
      status: 'customs',
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P9',
    name: 'Orphaned review vote referencing non-existent review must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'create',
    path: 'reviewVotes/missing-rev_uid-alice',
    payload: {
      reviewId: 'missing-rev',
      userId: 'uid-alice',
      createdAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P10',
    name: 'Non-atomic helpfulCount inflation on review must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'update',
    path: 'reviews/rev-1',
    payload: {
      helpfulCount: 99,
      updatedAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P11',
    name: 'Document ID poisoning with invalid characters must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'create',
    path: 'orders/bad$id!@#',
    payload: {
      trackingNumber: 'SF-2026-11111',
      userId: 'uid-alice',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'P12',
    name: 'Self-assigned admin privilege escalation must be denied',
    actor: { uid: 'uid-alice', email: 'alice@example.com', email_verified: true },
    operation: 'create',
    path: 'admins/uid-alice',
    payload: {
      role: 'admin',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];
