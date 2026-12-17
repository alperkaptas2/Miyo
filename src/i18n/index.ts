import { useSyncExternalStore } from 'react';

export type Language = 'tr' | 'en';

const LANG_STORAGE_KEY = 'miyo_language_v1';

const APP_TITLES: Record<Language, string> = {
  tr: 'MİYO — Müzikal İşitme, Yazma ve Okuma',
  en: 'MİYO — Musical Ear Training, Writing & Sight-Reading',
};

function detectInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'tr';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'tr' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }

  try {
    const browserLang =
      (typeof navigator !== 'undefined' &&
        (navigator.language || (Array.isArray(navigator.languages) ? navigator.languages[0] : ''))) ||
      'tr';
    return browserLang.toLowerCase().startsWith('tr') ? 'tr' : 'en';
  } catch {
    return 'tr';
  }
}

let currentLanguage: Language = detectInitialLanguage();
const listeners = new Set<() => void>();

function syncDocumentMetadata(lang: Language): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.title = APP_TITLES[lang];
}

syncDocumentMetadata(currentLanguage);

export function getLanguage(): Language {
  return currentLanguage;
}

export function isEn(lang: Language = currentLanguage): boolean {
  return lang === 'en';
}

export function pickLang<T>(tr: T, en: T, lang: Language = currentLanguage): T {
  return lang === 'en' ? en : tr;
}

export function formatPercent(value: number, lang: Language = currentLanguage): string {
  return lang === 'en' ? `${value}%` : `%${value}`;
}

export function setLanguage(next: Language): void {
  if (next === currentLanguage) return;
  currentLanguage = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    }
  } catch {
    // Ignore storage quota errors
  }
  syncDocumentMetadata(next);
  listeners.forEach((listener) => listener());
}

export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribeLanguage, getLanguage, () => 'tr');
}
