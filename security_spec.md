# MOTHERGUARD Security Specification

## 1. Data Invariants
1. Every document in `beneficiaries`, `healthLogs`, `vaccinations`, `sosAlerts`, `growthMilestones`, and `smsAlertLogs` MUST carry an `ownerId` strictly matching `request.auth.uid` on creation and immutable on updates.
2. User profiles in `/users/{userId}` contain PII (`email`, `phone`) and are strictly readable and writable only by the owner (`request.auth.uid == userId`) or a verified admin.
3. All `create` and `update` timestamps (`createdAt`, `updatedAt`) MUST match `request.time` (serverTimestamp) and `createdAt` is immutable after creation.
4. `healthLogs`, `vaccinations`, `sosAlerts`, `growthMilestones`, and `smsAlertLogs` MUST reference a `/beneficiaries/{beneficiaryId}` document owned by `request.auth.uid` (verified via `existsAfter` and `getAfter` to support atomic multi-document seeding batches).
5. Terminal state locking: `vaccinations` with `status == 'completed'` and `sosAlerts` with `status == 'resolved'` cannot be reverted or modified by non-admin users. `smsAlertLogs` are append-only immutable audit logs (`allow update: if false`).
6. All string fields enforce explicit `.size()` bounds and IDs enforce `^[a-zA-Z0-9_\-]+$`.
7. All `allow list` rules explicitly restrict `resource.data.ownerId == request.auth.uid` without `get()`/`exists()` inside `allow list`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/beneficiaries/b1` -> `PERMISSION_DENIED`
2. Unverified email write on `/users/uid1` -> `PERMISSION_DENIED`
3. Identity spoofing: creating a `beneficiary` with `ownerId: "victim_uid"` -> `PERMISSION_DENIED`
4. Shadow field injection: creating a `beneficiary` with an undeclared field `isVerified: true` -> `PERMISSION_DENIED`
5. ID poisoning: creating `/beneficiaries/bad!id$123` -> `PERMISSION_DENIED`
6. Orphaned health log: creating `/healthLogs/l1` pointing to non-existent `beneficiaryId: "missing"` -> `PERMISSION_DENIED`
7. Cross-owner health log: creating `/healthLogs/l2` pointing to another user's `beneficiaryId` -> `PERMISSION_DENIED`
8. Client timestamp spoofing: creating a record with `createdAt: "2020-01-01"` instead of `request.time` -> `PERMISSION_DENIED`
9. Terminal state bypass: updating a `resolved` SOS alert back to `active` -> `PERMISSION_DENIED`
10. Blanket list scraping: listing `/beneficiaries` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`
11. PII leak: reading `/users/other_uid` -> `PERMISSION_DENIED`
12. Value poisoning: updating `sosAlerts` `status` to a 500-char string or boolean -> `PERMISSION_DENIED`
13. Orphaned SMS log or tampered SMS audit update: mutating an existing `/smsAlertLogs/log1` -> `PERMISSION_DENIED`
