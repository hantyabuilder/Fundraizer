# Security Specification — AmanahFund Firestore Rules

## 1. Data Invariants
1. **Identity & Ownership**: Every `campaign`, `donor`, `donation`, `disbursement`, and `workspaceSetting` document must belong to an authenticated, email-verified user (`ownerId == request.auth.uid`), and `ownerId` is immutable after creation.
2. **RBAC Integrity**: Users cannot self-assign `role: 'admin'` during registration in `/users/{userId}` unless they are the bootstrapped admin email (`bogorjasaiklan@gmail.com` with `email_verified == true`), nor can they write to `/admins/{adminId}` unless they are already an admin.
3. **Referential Integrity & Atomicity**: A `donation` cannot exist without a valid `campaignId` and `donorId` belonging to the same `ownerId` (or admin), verified atomically via `existsAfter` and `getAfter`. A `disbursement` cannot exist without a valid `campaignId` verified atomically via `existsAfter` and `getAfter`.
4. **PII Isolation**: `/users/{userId}` and `/donors/{donorId}` contain PII (`email`, `phone`, `address`) and are strictly readable only by the document owner (`ownerId == request.auth.uid` / `uid == userId`) or a verified `isAdmin()`.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on both create and update.
6. **Terminal State Locking**:
   - A `campaign` with `status == 'selesai'` cannot be modified by non-admin users.
   - A `donation` with `status == 'terverifikasi'` or `'dibatalkan'` cannot change status for non-admin users.
   - A `disbursement` with `status == 'tersalurkan'` cannot be modified by non-admin users.

## 2. The "Dirty Dozen" Payloads
1. **Identity Spoofing on Campaign Create**: `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`. -> `PERMISSION_DENIED`.
2. **Ghost Field / Shadow Update**: `title: "Valid"`, plus injected `isVerified: true` or `adminOverride: true`. -> `PERMISSION_DENIED`.
3. **Role Self-Escalation on User Create**: Creating `/users/attacker` with `role: "admin"`. -> `PERMISSION_DENIED`.
4. **Unverified Email Bypass**: Attempting write with `email_verified: false`. -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Creating `/campaigns/<200-char-invalid-id>` or special characters `../admin`. -> `PERMISSION_DENIED`.
6. **Timestamp Forgery**: Setting `createdAt` or `updatedAt` to a past/future client timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
7. **Orphaned Donation**: Creating `/donations/d1` referencing a nonexistent `campaignId: "ghost-campaign"`. -> `PERMISSION_DENIED`.
8. **Cross-Tenant Reference Hijack**: Creating `/donations/d1` referencing another user's `campaignId`. -> `PERMISSION_DENIED`.
9. **Terminal State Tampering**: Updating a `donation` from `status: "terverifikasi"` back to `"menunggu"` as non-admin. -> `PERMISSION_DENIED`.
10. **PII Blanket List / Cross-User Read**: Querying `/donors` without `ownerId == request.auth.uid` filter as non-admin. -> `PERMISSION_DENIED`.
11. **Value Type & Boundary Poisoning**: Setting `campaigns.targetAmount: -5000` or `campaigns.title` > 140 chars. -> `PERMISSION_DENIED`.
12. **Immortal Field Mutation**: Updating `campaign.ownerId` or `campaign.createdAt` on an existing document. -> `PERMISSION_DENIED`.
