/**
 * Phase 0 Security TDD Test Specification for MİYO Firestore Security Rules.
 * Verifies all 12 "Dirty Dozen" adversarial payloads return PERMISSION_DENIED
 * and valid owner operations succeed when run against the Firebase Rules Unit Testing emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authUid: string | null;
  emailVerified: boolean;
  targetDocId: string;
  expectedResult: 'PERMISSION_DENIED';
  payloadPatch?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read denied',
    operation: 'get',
    authUid: null,
    emailVerified: false,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email write denied',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: false,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user profile read denied',
    operation: 'get',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_b',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Collection list scraping denied',
    operation: 'list',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing uid mismatch denied',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
    payloadPatch: { uid: 'user_b' },
  },
  {
    id: 6,
    name: 'Shadow ghost field injection denied',
    operation: 'create',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
    payloadPatch: { isAdmin: true },
  },
  {
    id: 7,
    name: 'Path ID poisoning denied',
    operation: 'create',
    authUid: 'bad$id!!',
    emailVerified: true,
    targetDocId: 'bad$id!!',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Oversized profileName denied',
    operation: 'update',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
    payloadPatch: { profileName: 'A'.repeat(200) },
  },
  {
    id: 9,
    name: 'Out-of-range unlockedLevel denied',
    operation: 'update',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
    payloadPatch: { unlockedLevel: 99 },
  },
  {
    id: 10,
    name: 'Impossible totalCorrect > totalAnswered denied',
    operation: 'update',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
    payloadPatch: { totalAnswered: 5, totalCorrect: 50 },
  },
  {
    id: 11,
    name: 'Immutable createdAt mutation denied',
    operation: 'update',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
    payloadPatch: { createdAt: '1999-01-01T00:00:00Z' },
  },
  {
    id: 12,
    name: 'Client-forged updatedAt timestamp denied',
    operation: 'update',
    authUid: 'user_a',
    emailVerified: true,
    targetDocId: 'user_a',
    expectedResult: 'PERMISSION_DENIED',
    payloadPatch: { updatedAt: '2020-01-01T00:00:00Z' },
  },
];
