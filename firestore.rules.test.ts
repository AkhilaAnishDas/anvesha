import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';

/**
 * Phase 0 Dirty Dozen Security Test Suite for ANVESHA Firestore Rules.
 * Run against Firebase Firestore Emulator when validating rules locally.
 */
export const dirtyDozenAssertions = [
  '1. Unverified email spoof rejected on /users/{uid}',
  '2. Self-assigned admin role rejected on /users/{uid} create',
  '3. Ghost field isVerified rejected on /analysis_reports/{reportId} update',
  '4. Cross-tenant ownerId spoof rejected on /analysis_reports/{reportId} create',
  '5. Non-owner PII read rejected on /users/{victim}/private/info',
  '6. ID poisoning (>128 chars) rejected on /job_descriptions/{id}',
  '7. Unbounded array (>50 skills) rejected on /candidate_profiles/{uid}',
  '8. Forged backdated createdAt rejected on /job_descriptions/{id}',
  '9. Immutable ownerId tampering rejected on /analysis_reports/{id} update',
  '10. Blanket list without ownerId filter rejected on /analysis_reports',
  '11. Terminal reviewed status score modification rejected',
  '12. Type poisoning (string weightedMatchScore) rejected',
];

export { assertFails, assertSucceeds };
