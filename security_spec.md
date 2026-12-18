# Videos AI — Firestore Security Specification

## 1. Data Invariants
1. A user document can only be created for `request.auth.uid`, initialized with `credits == 20`, `subscriptionPlan == 'free'`, `role == 'user'`, and server timestamps (`request.time`).
2. Non-admin users can never read another user's private profile, PII (`email`), credits, transactions, or subscriptions.
3. Non-admin users can never increase their own `credits` except via an atomic refund bound to an active (`queued` or `processing`) generation transitioning to terminal `failed` state (`getAfter()`), restoring at most `creditsReserved`.
4. Every `generation` creation must reference an enabled model in `/models/{model}` and atomically deduct `creditsReserved >= model.creditCost` from `/users/{uid}` in the same write batch (`getAfter()`).
5. Terminal states (`failed`, `completed`) on `/generations/{generationId}` cannot revert to active states or modify credit amounts.
6. Only verified administrators (`email == 'romeorio6669@gmail.com' && email_verified == true` or existence in `/admins/{uid}`) may modify `/models`, `/plans`, `/settings`, `/admins`, or adjust user credits/subscriptions.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role on Signup**: `{ userId: "u1", role: "admin", credits: 20, subscriptionPlan: "free" }` -> `PERMISSION_DENIED`.
2. **Inflated Welcome Credits**: `{ userId: "u1", role: "user", credits: 99999, subscriptionPlan: "free" }` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Profile Update**: `{ name: "Alice", isVerified: true, updatedAt: serverTimestamp() }` -> `PERMISSION_DENIED`.
4. **Arbitrary Credit Minting by Owner**: `{ credits: 5000, updatedAt: serverTimestamp() }` -> `PERMISSION_DENIED`.
5. **Cross-User PII Read**: Authenticated as `u2`, `get(/users/u1)` -> `PERMISSION_DENIED`.
6. **Unbounded List Scraping**: Authenticated as `u2`, `list(/users)` or `list(/transactions)` without owner filter -> `PERMISSION_DENIED`.
7. **Zero-Cost Generation Bypass**: Creating `/generations/g1` with `creditsReserved: 0` when model costs `10` -> `PERMISSION_DENIED`.
8. **Orphaned Model Reference**: Creating `/generations/g1` with `model: "nonexistent-model"` -> `PERMISSION_DENIED`.
9. **Double-Refund Replay Attack**: Updating `/generations/g1` from `failed` back to `queued` or refunding twice -> `PERMISSION_DENIED`.
10. **Path Variable ID Poisoning**: Creating `/generations/..%2Fadmin` or 1.5KB ID string -> `PERMISSION_DENIED`.
11. **Client Timestamp Forgery**: Creating `/generations/g1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
12. **Unverified Admin Email Spoof**: Request with `token.email == 'romeorio6669@gmail.com'` and `token.email_verified == false` updating `/plans/pro` -> `PERMISSION_DENIED`.
