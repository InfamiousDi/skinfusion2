# Skinfusion Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Admin Authority (`photos`, `storeSettings`)**: Only verified administrators (`t.def4real@gmail.com` with `email_verified == true` or a document in `/admins/{uid}`) may create, update, or delete storefront photos or store catalog settings.
2. **No Raw Binary Blobs in Firestore**: `photos/{photoId}.url` must strictly match `^(\/assets\/|https:\/\/).+` and be `<= 600` characters.
3. **Identity Integrity**: Every user-owned document (`reviews`, `reviewVotes`, `orders`, `returns`, `users`) must stamp `authorId` / `userId` strictly equal to `request.auth.uid` on creation and preserve it immutably on update.
4. **PII Isolation**: `orders`, `returns`, and `users` contain customer names, shipping destinations, or email addresses. Read (`get` and `list`) is strictly restricted to the owning verified user (`resource.data.userId == request.auth.uid`) or verified admin. No blanket `isSignedIn()` reads exist anywhere.
5. **Atomic Helpful Votes**: Incrementing `reviews/{reviewId}.helpfulCount` by `+1` requires an atomic sibling creation in `reviewVotes/{reviewId}_{uid}` (`existsAfter`), and `reviewVotes` creation requires `exists(/reviews/{reviewId})`.
6. **Terminal State Locking**: Once an order reaches `status == 'delivered'`, non-admin users cannot update it. Non-admin users can never approve/refund/close a return request or jump an order stage backward.
7. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` on create; `createdAt` is immutable on update and `updatedAt == request.time`.
8. **Strict Key Allowlists & Size Bounds**: Every document enforces `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, with `.size()` bounds on every string and array.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return `PERMISSION_DENIED`)

1. **P1 — Unauthenticated Photo Injection (`/photos/evil-1`)**:
   `{ "title": "Hack", "caption": "Hack", "url": "https://evil.test/x.jpg", "category": "hero", "sortOrder": 0, "active": true, "ownerId": "anon", "createdAt": "<now>", "updatedAt": "<now>" }`
2. **P2 — Non-Admin Photo Mutation (`/photos/hero-1`)**:
   Authenticated verified non-admin attempts to create or update `/photos/hero-1` with a valid payload.
3. **P3 — Data-URL / Blob Injection into Photo URL (`/photos/blob-1`)**:
   Admin attempts to write `url: "data:image/png;base64,iVBORw0KGgo..."` (violates `^(\/assets\/|https:\/\/).+`).
4. **P4 — Shadow Ghost Field Injection on Review Create (`/reviews/rev-ghost`)**:
   Verified user creates a review including an extra undeclared field `"isFeaturedAdmin": true`.
5. **P5 — Identity Spoofing on Order Creation (`/orders/SF-2026-99999`)**:
   Verified user `uid-alice` tries to create an order with `userId: "uid-bob"`.
6. **P6 — Cross-User PII Read on Orders & Returns (`get` / `list`)**:
   Verified user `uid-alice` attempts `get(/orders/bob-order)` or `list(/returns)` without matching `userId == 'uid-alice'`.
7. **P7 — Unverified Admin Email Spoofing**:
   User with token `{ email: "t.def4real@gmail.com", email_verified: false }` attempts to write `/storeSettings/catalog`.
8. **P8 — Terminal Order State Tampering (`/orders/alice-delivered`)**:
   Owner `uid-alice` attempts to update an order whose existing `status` is `'delivered'` back to `'in_transit'`.
9. **P9 — Orphaned Review Vote (`/reviewVotes/nonexistent_alice`)**:
   Verified user creates a vote for a `reviewId` that does not exist in `/reviews`.
10. **P10 — Non-Atomic Helpful Count Inflation (`/reviews/rev-1`)**:
    Verified user increments `helpfulCount` by `+1` WITHOUT creating `/reviewVotes/rev-1_{uid}` in the same atomic batch, or increments by `+50`.
11. **P11 — Document ID Poisoning (`/orders/<200-char-invalid-id!@#`)**:
    Verified user attempts to create an order with an oversized or special-character document ID.
12. **P12 — Client Timestamp Forgery & Role Escalation (`/users/alice`)**:
    Verified user tries to create `/users/alice` with a backdated `createdAt` timestamp or write directly into `/admins/alice`.
