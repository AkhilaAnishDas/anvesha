# ANVESHA Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A user account document `/users/{userId}` can only be created or read by the authenticated verified owner (`request.auth.uid == userId`) or an administrator, and users cannot self-elevate `accountType` to `"admin"`.
2. Personally identifiable information (`email`, `phone`, `city`, `country`) is isolated in `/users/{userId}/private/info` and is never readable by non-owners.
3. Every `job_descriptions`, `analysis_reports`, `saved_jobs`, and `support_requests` record must carry an immutable `ownerId` / `userId` matching `request.auth.uid` on creation.
4. All document IDs must match `^[a-zA-Z0-9_\-]+$` with length `<= 128` to prevent ID poisoning.
5. All strings enforce explicit `.size()` upper bounds and all arrays enforce bounded `.size()` checks.
6. All `createdAt` and `updatedAt` timestamps must equal `request.time`, with `createdAt` immutable on updates.
7. Once a `support_requests` document reaches `status == 'resolved'` or an `analysis_reports` document is finalized (`humanReviewStatus == 'reviewed'`), non-admin writes cannot arbitrarily revert or alter immutable fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoof**: Write to `/users/u1` with `email_verified: false` claiming admin email -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role**: Create `/users/u1` with `accountType: "admin"` as non-admin -> `PERMISSION_DENIED`.
3. **Ghost Field / Shadow Update**: Update `/analysis_reports/r1` adding `isVerified: true` -> `PERMISSION_DENIED`.
4. **Cross-Tenant Ownership Spoof**: Create `/analysis_reports/r2` with `ownerId: "victimUid"` -> `PERMISSION_DENIED`.
5. **PII Leak Read**: Read `/users/victimUid/private/info` as another signed-in user -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create `/job_descriptions/<200-char-junk-id>` -> `PERMISSION_DENIED`.
7. **Unbounded Array Exhaustion**: Create `/candidate_profiles/u1` with 200 items in `skills` -> `PERMISSION_DENIED`.
8. **Timestamp Forgery**: Create `/job_descriptions/j1` with backdated client `createdAt` -> `PERMISSION_DENIED`.
9. **Immutable Field Tampering**: Update `/analysis_reports/r1` modifying `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
10. **Blanket List Scraping**: List `/analysis_reports` without `ownerId == request.auth.uid` filter -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Non-admin attempting to update a `reviewed` report's `weightedMatchScore` -> `PERMISSION_DENIED`.
12. **Type Poisoning**: Update `weightedMatchScore` with a string `"100%"` instead of a number -> `PERMISSION_DENIED`.
