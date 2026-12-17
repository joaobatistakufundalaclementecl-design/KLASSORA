# KLASSORA Security Specification (Phase 0: Payload-First TDD)

## 1. Data Invariants
1. **PII Isolation**: `/users/{userId}` contains email, phone, and optional `secondPassword`. Only the owner (`request.auth.uid == userId`) or verified Admins may read `/users/{userId}`. Public directory lookups use `/publicProfiles/{userId}` with zero PII.
2. **No Self-Assigned Admin Privileges**: A user registering their own `/users/{userId}` or `/publicProfiles/{userId}` may only select `student`, `instructor`, or `seller` unless their verified email is the bootstrapped Principal Admin (`joaobatistakufundalaclementecl@gmail.com`).
3. **Mandatory Terms Acceptance**: Every user document requires `termsAccepted == true` on creation.
4. **Immutable Ownership & Commission Math**: On `/orders`, `buyerId` must equal `request.auth.uid`, `grossAmountKz >= 0`, `platformCommissionKz == Math.round(grossAmountKz * 0.2)`, and `sellerNetKz == grossAmountKz - platformCommissionKz`.
5. **Enrollment & Certificate Integrity**: An enrollment or certificate cannot be created without an existing `courseId` in `/courses` and `studentId == request.auth.uid`.
6. **Admin Hierarchical Control**: Only `main_admin` can approve/reject `/adminRequests/{requestId}`, issue `/payouts`, suspend/reactivate accounts, or delete courses/books.
7. **Terminal State Locking**: `/adminRequests` with `status != 'pending'` cannot be re-decided; `/complaints` with `status == 'resolved'` cannot be modified by non-admins.
8. **Temporal & ID Integrity**: Document IDs match `^[a-zA-Z0-9_-]+$` (<= 128 chars). Server timestamps (`createdAt` / `updatedAt` via `serverTimestamp()`) are strictly validated against `request.time`.
9. **Automatic Withdrawal Fee & Balance Math**: On `/withdrawals/{withdrawalId}`, `userId == request.auth.uid`, `grossAmountKz >= 100`, `adminFeeKz` is 20% of `grossAmountKz`, `adminFeeKz + netAmountKz == grossAmountKz`, and `balanceBeforeKz - grossAmountKz == remainingBalanceKz >= 0`. Records are immutable once created.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Privilege Escalation on Create**: Student creates `/users/{uid}` with `role: "main_admin"`.
2. **Privilege Escalation on Update**: Instructor updates own `/users/{uid}` changing `role` to `"main_admin"` or `status` from `"suspended"` to `"active"`.
3. **Ghost Field Injection (Shadow Update)**: User updates `/users/{uid}` adding `{ "isVerified": true }`.
4. **Email Spoofing**: Unverified token (`email_verified: false`) with `email: "joaobatistakufundalaclementecl@gmail.com"` attempts admin read on `/users`.
5. **PII Leak Attempt**: Authenticated student attempts `get` or `list` on another user's `/users/{otherUid}`.
6. **Unpaid / Forged Order Buyer**: Student creates `/orders/{id}` with `buyerId: "other-uid"`.
7. **20% Commission Tampering**: Buyer creates `/orders/{id}` with `grossAmountKz: 20000`, `platformCommissionKz: 0`, `sellerNetKz: 20000`.
8. **Orphaned Enrollment**: Student creates `/enrollments/{id}` referencing nonexistent `courseId: "fake-course-999"`.
9. **Unauthorized Warning Forgery**: Student creates `/warnings/{id}` against an instructor.
10. **Aux Admin Bypassing Main Admin**: Aux Admin attempts to update `/adminRequests/{id}` `status` to `"approved"`.
11. **ID Poisoning**: User attempts to write `/courses/{200-char-invalid-id!@#}`.
12. **Blanket Query Scraping**: Student attempts to `list` `/messages` where they are neither `senderId` nor `recipientId`.
13. **Withdrawal Fee Bypass**: User attempts to create `/withdrawals/{id}` with `adminFeeKz: 0` or `remainingBalanceKz < 0`.
