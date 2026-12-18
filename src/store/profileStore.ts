import {
  createFreshProgress,
  isValidProfileName,
  normalizeProgress,
  sanitizeProfileName,
} from '../firebase';
import { UserProgress } from '../types/music';

const PROFILES_STORAGE_KEY = 'miyo_student_profiles_v1';

export interface LocalStudentProfile {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  progress: UserProgress;
}

export interface LocalProfileRegistry {
  activeProfileId: string | null;
  profiles: Record<string, LocalStudentProfile>;
}

function createEmptyRegistry(): LocalProfileRegistry {
  return {
    activeProfileId: null,
    profiles: {},
  };
}

export function loadLocalProfileRegistry(): LocalProfileRegistry {
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return createEmptyRegistry();
    const parsed = JSON.parse(raw) as Partial<LocalProfileRegistry>;
    const profiles: Record<string, LocalStudentProfile> = {};
    if (parsed.profiles && typeof parsed.profiles === 'object') {
      Object.entries(parsed.profiles).forEach(([id, entry]) => {
        if (!entry || typeof entry !== 'object') return;
        const cleanName = sanitizeProfileName(typeof entry.name === 'string' ? entry.name : '');
        if (!isValidProfileName(cleanName)) return;
        profiles[id] = {
          id,
          name: cleanName,
          createdAt: typeof entry.createdAt === 'number' ? entry.createdAt : Date.now(),
          updatedAt: typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
          progress: normalizeProgress(entry.progress),
        };
      });
    }
    const activeProfileId =
      typeof parsed.activeProfileId === 'string' && profiles[parsed.activeProfileId]
        ? parsed.activeProfileId
        : null;
    return { activeProfileId, profiles };
  } catch {
    return createEmptyRegistry();
  }
}

export function saveLocalProfileRegistry(registry: LocalProfileRegistry): void {
  try {
    window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(registry));
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeNameLookupKey(name: string): string {
  return sanitizeProfileName(name).toLocaleLowerCase('tr-TR');
}

export function createLocalProfile(
  registry: LocalProfileRegistry,
  rawName: string
): { registry: LocalProfileRegistry; profile: LocalStudentProfile } {
  const cleanName = sanitizeProfileName(rawName);
  const id = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const now = Date.now();
  const profile: LocalStudentProfile = {
    id,
    name: cleanName,
    createdAt: now,
    updatedAt: now,
    progress: createFreshProgress(),
  };
  const nextRegistry: LocalProfileRegistry = {
    activeProfileId: id,
    profiles: {
      ...registry.profiles,
      [id]: profile,
    },
  };
  saveLocalProfileRegistry(nextRegistry);
  return { registry: nextRegistry, profile };
}

export function updateLocalProfileProgress(
  registry: LocalProfileRegistry,
  profileId: string,
  progress: UserProgress
): LocalProfileRegistry {
  const existing = registry.profiles[profileId];
  if (!existing) return registry;
  const nextRegistry: LocalProfileRegistry = {
    ...registry,
    profiles: {
      ...registry.profiles,
      [profileId]: {
        ...existing,
        updatedAt: Date.now(),
        progress,
      },
    },
  };
  saveLocalProfileRegistry(nextRegistry);
  return nextRegistry;
}

export function renameLocalProfile(
  registry: LocalProfileRegistry,
  profileId: string,
  rawName: string
): LocalProfileRegistry {
  const existing = registry.profiles[profileId];
  if (!existing) return registry;
  const cleanName = sanitizeProfileName(rawName);
  const nextRegistry: LocalProfileRegistry = {
    ...registry,
    profiles: {
      ...registry.profiles,
      [profileId]: {
        ...existing,
        name: cleanName,
        updatedAt: Date.now(),
      },
    },
  };
  saveLocalProfileRegistry(nextRegistry);
  return nextRegistry;
}

export function deleteLocalProfile(
  registry: LocalProfileRegistry,
  profileId: string
): LocalProfileRegistry {
  const rest = { ...registry.profiles };
  delete rest[profileId];
  const nextRegistry: LocalProfileRegistry = {
    activeProfileId: registry.activeProfileId === profileId ? null : registry.activeProfileId,
    profiles: rest,
  };
  saveLocalProfileRegistry(nextRegistry);
  return nextRegistry;
}

export function getSortedLocalProfiles(registry: LocalProfileRegistry): LocalStudentProfile[] {
  return Object.values(registry.profiles).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getProfileInitials(name: string): string {
  const parts = sanitizeProfileName(name).split(' ').filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr-TR');
}
