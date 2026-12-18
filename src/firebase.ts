import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  CategoryStats,
  LevelId,
  LevelProgress,
  MAX_LEVEL_ID,
  SkillCategory,
  UserProgress,
} from './types/music';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Synchronized with firebase-blueprint.json & firestore.rules
export const PROFILE_NAME_MIN_LENGTH = 2;
export const PROFILE_NAME_MAX_LENGTH = 40;
const LAST_ACTIVE_DATE_REGEX = /^$|^\d{4}-\d{2}-\d{2}$/;

export const ALL_LEVEL_IDS: LevelId[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
];
export const ALL_SKILL_CATEGORIES: SkillCategory[] = [
  'note_reading',
  'multi_clef_reading',
  'consonance_dissonance',
  'basic_intervals',
  'perfect_intervals',
  'wide_intervals',
  'multi_note',
  'chords',
  'cadences',
  'dictation',
  'rhythm',
  'key_signatures',
  'scales',
  'modes',
  'dynamics_articulation',
  'bass_dictation',
  'four_note_chords',
  'harmonic_progressions',
];

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate Firestore connectivity once on startup
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function sanitizeProfileName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, PROFILE_NAME_MAX_LENGTH);
}

export function isValidProfileName(raw: string): boolean {
  const cleaned = sanitizeProfileName(raw);
  return cleaned.length >= PROFILE_NAME_MIN_LENGTH && cleaned.length <= PROFILE_NAME_MAX_LENGTH;
}

function clampInt(val: unknown, min: number, max: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : min;
  return Math.max(min, Math.min(max, n));
}

export function createFreshProgress(): UserProgress {
  const levels = {} as Record<LevelId, LevelProgress>;
  ALL_LEVEL_IDS.forEach((id) => {
    levels[id] = {
      practicedCount: 0,
      practiceCorrect: 0,
      examAttempts: 0,
      bestExamScore: 0,
      examPassed: false,
    };
  });

  const categories = {} as Record<SkillCategory, CategoryStats>;
  ALL_SKILL_CATEGORIES.forEach((cat) => {
    categories[cat] = { attempts: 0, correct: 0 };
  });

  return {
    unlockedLevel: 4,
    totalAnswered: 0,
    totalCorrect: 0,
    currentStreakDays: 0,
    lastActiveDate: null,
    bestAnswerStreak: 0,
    levels,
    categories,
  };
}

function serializeProgressFields(progress: UserProgress) {
  const totalAnswered = clampInt(progress.totalAnswered, 0, 1000000);
  const totalCorrect = clampInt(progress.totalCorrect, 0, totalAnswered);
  const unlockedLevel = clampInt(progress.unlockedLevel, 4, MAX_LEVEL_ID);
  const currentStreakDays = clampInt(progress.currentStreakDays, 0, 10000);
  const bestAnswerStreak = clampInt(progress.bestAnswerStreak, 0, 1000000);
  const rawDate = typeof progress.lastActiveDate === 'string' ? progress.lastActiveDate.trim() : '';
  const lastActiveDate = LAST_ACTIVE_DATE_REGEX.test(rawDate) ? rawDate : '';

  const levels: Record<string, LevelProgress> = {};
  ALL_LEVEL_IDS.forEach((id) => {
    const src = progress.levels?.[id];
    const practicedCount = clampInt(src?.practicedCount, 0, 1000000);
    const practiceCorrect = clampInt(src?.practiceCorrect, 0, practicedCount);
    levels[String(id)] = {
      practicedCount,
      practiceCorrect,
      examAttempts: clampInt(src?.examAttempts, 0, 100000),
      bestExamScore: clampInt(src?.bestExamScore, 0, 100),
      examPassed: Boolean(src?.examPassed),
    };
  });

  const categories: Record<string, CategoryStats> = {};
  ALL_SKILL_CATEGORIES.forEach((cat) => {
    const src = progress.categories?.[cat];
    const attempts = clampInt(src?.attempts, 0, 1000000);
    categories[cat] = {
      attempts,
      correct: clampInt(src?.correct, 0, attempts),
    };
  });

  return {
    unlockedLevel,
    totalAnswered,
    totalCorrect,
    currentStreakDays,
    lastActiveDate,
    bestAnswerStreak,
    levels,
    categories,
  };
}

export function normalizeProgress(raw: unknown): UserProgress {
  const base = createFreshProgress();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Record<string, unknown>;

  const totalAnswered = clampInt(data.totalAnswered, 0, 1000000);
  const totalCorrect = clampInt(data.totalCorrect, 0, totalAnswered);
  const unlockedLevel = clampInt(data.unlockedLevel, 4, MAX_LEVEL_ID) as LevelId;
  const currentStreakDays = clampInt(data.currentStreakDays, 0, 10000);
  const bestAnswerStreak = clampInt(data.bestAnswerStreak, 0, 1000000);
  const rawDate = typeof data.lastActiveDate === 'string' ? data.lastActiveDate.trim() : '';
  const lastActiveDate = rawDate && LAST_ACTIVE_DATE_REGEX.test(rawDate) ? rawDate : null;

  const rawLevels = (data.levels && typeof data.levels === 'object' ? data.levels : {}) as Record<
    string,
    Partial<LevelProgress>
  >;
  ALL_LEVEL_IDS.forEach((id) => {
    const entry = rawLevels[String(id)] ?? rawLevels[id as unknown as string];
    if (entry && typeof entry === 'object') {
      const practicedCount = clampInt(entry.practicedCount, 0, 1000000);
      base.levels[id] = {
        practicedCount,
        practiceCorrect: clampInt(entry.practiceCorrect, 0, practicedCount),
        examAttempts: clampInt(entry.examAttempts, 0, 100000),
        bestExamScore: clampInt(entry.bestExamScore, 0, 100),
        examPassed: Boolean(entry.examPassed),
      };
    }
  });

  const rawCategories = (
    data.categories && typeof data.categories === 'object' ? data.categories : {}
  ) as Record<string, Partial<CategoryStats>>;
  ALL_SKILL_CATEGORIES.forEach((cat) => {
    const entry =
      rawCategories[cat] ??
      (cat === 'scales' ? rawCategories['scales_modes'] : undefined);
    if (entry && typeof entry === 'object') {
      const attempts = clampInt(entry.attempts, 0, 1000000);
      base.categories[cat] = {
        attempts,
        correct: clampInt(entry.correct, 0, attempts),
      };
    }
  });

  return {
    unlockedLevel,
    totalAnswered,
    totalCorrect,
    currentStreakDays,
    lastActiveDate,
    bestAnswerStreak,
    levels: base.levels,
    categories: base.categories,
  };
}

export interface CloudStudentProfile {
  uid: string;
  profileName: string;
  progress: UserProgress;
}

export async function fetchCloudStudentProfile(uid: string): Promise<CloudStudentProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const profileName = sanitizeProfileName(
      typeof data.profileName === 'string' ? data.profileName : ''
    );
    if (!isValidProfileName(profileName)) return null;
    const normalized = normalizeProgress(data);
    // Seamlessly upgrade legacy cloud documents to the 18-level / separate scales & modes schema
    const rawLevels = data.levels as Record<string, unknown> | undefined;
    const rawCategories = data.categories as Record<string, unknown> | undefined;
    if (
      !rawLevels ||
      !('18' in rawLevels) ||
      !rawCategories ||
      !('modes' in rawCategories) ||
      'scales_modes' in rawCategories
    ) {
      void updateCloudStudentProgress(uid, normalized).catch(() => {});
    }
    return {
      uid,
      profileName,
      progress: normalized,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCloudStudentProfile(
  uid: string,
  rawProfileName: string,
  initialProgress: UserProgress = createFreshProgress()
): Promise<CloudStudentProfile> {
  const profileName = sanitizeProfileName(rawProfileName);
  if (!isValidProfileName(profileName)) {
    throw new Error('Invalid profile name length');
  }
  const path = `users/${uid}`;
  const serialized = serializeProgressFields(initialProgress);
  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      profileName,
      ...serialized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      profileName,
      progress: normalizeProgress(serialized),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudStudentProgress(
  uid: string,
  progress: UserProgress
): Promise<void> {
  const path = `users/${uid}`;
  const serialized = serializeProgressFields(progress);
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...serialized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameCloudStudentProfile(
  uid: string,
  rawProfileName: string
): Promise<string> {
  const profileName = sanitizeProfileName(rawProfileName);
  if (!isValidProfileName(profileName)) {
    throw new Error('Invalid profile name length');
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      profileName,
      updatedAt: serverTimestamp(),
    });
    return profileName;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}
