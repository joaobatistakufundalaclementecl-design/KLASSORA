# KLASSORA Security Specification (Phase 0: Payload-First TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` contains email, phone, and optional `secondPassword`. Only the owner (`request.auth.uid == userId`) or verified Admins may read `/users/{userId}`. Public directory lookups use `/publicProfiles/{userId}` with zero PII.
2. **No Self-Assigned Admin Privileges**: A user registering their own `/users/{userId}` or `/publicProfiles/{userId}` may only select `student`, `instructor`, or `seller` unless their verified email is the bootstrapped Principal Admin (`joaobatistakufundalaclementecl@gmail.com`).
3. **Mandatory Terms Acceptance**: Every user document requires `termsAccepted == true` on creation.
4. **Immutable Ownership & Commission Math**: On `/orders`, `buyerId` must equal `request.auth.uid`, `grossAmountKz >= 0`, `platformCommissionKz == Math.round(grossAmountKz * 0.2)`, and `sellerNetKz == grossAmountKz - platformCommissionKz`.
5. **Enrollment & Product Unlock Integrity**: An enrollment is only created by `main_admin` upon confirming a paid order (`/orders/{orderId}` transitions from `'pending_verification'` to `'confirmed'`). Every order starts as `'pending_verification'` so video lessons and books only unlock after payment and Main Admin approval.
6. **Admin Hierarchical Control**: Only `main_admin` can approve/reject `/adminRequests/{requestId}`, `/orders/{orderId}`, `/deposits/{depositId}`, `/extraYields/{yieldId}`, `/transferProofs/{proofId}`, issue `/payouts`, suspend/reactivate accounts, or delete courses/books.
7. **Terminal State Locking**: `/adminRequests` with `status != 'pending'` cannot be re-decided; `/complaints` with `status == 'resolved'` cannot be modified by non-admins.
8. **Temporal & ID Integrity**: Document IDs match `^[a-zA-Z0-9_-]+$` (<= 128 chars). Server timestamps (`createdAt` / `updatedAt` via `serverTimestamp()`) are strictly validated against `request.time`.
9. **Automatic Withdrawal Fee & Balance Math**: On `/withdrawals/{withdrawalId}`, `userId == request.auth.uid`, `grossAmountKz >= 100`, `adminFeeKz` is 20% of `grossAmountKz`, `adminFeeKz + netAmountKz == grossAmountKz`, and `balanceBeforeKz - grossAmountKz == remainingBalanceKz >= 0`. Records are immutable once created.
10. **Pending Deposit & Proof Verification**: On `/deposits/{depositId}`, `userId == request.auth.uid`, `amountKz >= 100 && amountKz <= 100000000`, `balanceBeforeKz >= 0`, `balanceBeforeKz + amountKz == balanceAfterKz`, and creation enforces `status == 'pending_approval'`. Only `main_admin` can approve (`'confirmed'`) or reject (`'rejected'`).
11. **Extra Yield Minimum, Approval & Maturity Integrity**: On `/extraYields/{yieldId}`, `userId == request.auth.uid`, `principalKz >= 2000`, `bonusKz` strictly matches the plan's multiplier (`15d`: 25%, `30d`: 50%, `90d`: 150%, `180d`: 300%), `totalReturnKz == principalKz + bonusKz`, creation enforces `status == 'pending_approval'`, only `main_admin` can activate/pause/reject/cancel, and owners may only settle `'active'` -> `'matured'` when `request.time >= existing().maturityAt`.
12. **Bank Transfer Proof Queue**: On `/transferProofs/{proofId}`, students, instructors, sellers, and auxiliary admins create receipts with `status == 'pending_approval'`. Only the owner and `main_admin` may read, and only `main_admin` may approve or reject.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Privilege Escalation on Create**: Student creates `/users/{uid}` with `role: "main_admin"`.
2. **Privilege Escalation on Update**: Instructor updates own `/users/{uid}` changing `role` to `"main_admin"` or `status` from `"suspended"` to `"active"`.
3. **Ghost Field Injection (Shadow Update)**: User updates `/users/{uid}` adding `{ "isVerified": true }`.
4. **Email Spoofing**: Unverified token (`email_verified: false`) with `email: "joaobatistakufundalaclementecl@gmail.com"` attempts admin read on `/users`.
5. **PII Leak Attempt**: Authenticated student attempts `get` or `list` on another user's `/users/{otherUid}`.
6. **Unpaid / Forged Order Buyer**: Student creates `/orders/{id}` with `buyerId: "other-uid"` or `status: "confirmed"`.
7. **20% Commission Tampering**: Buyer creates `/orders/{id}` with `grossAmountKz: 20000`, `platformCommissionKz: 0`, `sellerNetKz: 20000`.
8. **Orphaned / Self-Unlocked Enrollment**: Student attempts to create `/enrollments/{id}` directly without `main_admin` approval.
9. **Unauthorized Warning Forgery**: Student creates `/warnings/{id}` against an instructor.
10. **Aux Admin Bypassing Main Admin**: Aux Admin attempts to update `/adminRequests/{id}`, `/orders/{id}`, `/deposits/{id}`, `/extraYields/{id}`, or `/transferProofs/{id}` to `"approved"` / `"confirmed"`.
11. **ID Poisoning**: User attempts to write `/courses/{200-char-invalid-id!@#}`.
12. **Blanket Query Scraping**: Student attempts to `list` `/messages` where they are neither `senderId` nor `recipientId`.
13. **Withdrawal Fee Bypass**: User attempts to create `/withdrawals/{id}` with `adminFeeKz: 0` or `remainingBalanceKz < 0`.
14. **Deposit Self-Confirmation / Balance Manipulation**: User attempts to create `/deposits/{id}` with `status: "confirmed"` or `balanceBeforeKz + amountKz != balanceAfterKz`.
15. **Self-Activated / Inflated Extra Yield**: User attempts to create `/extraYields/{id}` with `principalKz: 500`, `status: "active"`, or inflated `bonusKz`, or claims `'matured'` before `request.time >= existing().maturityAt`.
16. **Transfer Proof Self-Approval**: Aux Admin or user attempts to create `/transferProofs/{id}` with `status: "approved"` or approve their own proof.

