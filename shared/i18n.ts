import { useSyncExternalStore } from 'react';

/**
 * TD Fliperama speaks English and Brazilian Portuguese. The player picks a language on the hub;
 * it lives in localStorage, which the hub and every game page share.
 */
export type Language = 'en' | 'pt';

export const LANGUAGES: readonly Language[] = ['en', 'pt'];
export const LANGUAGE_STORAGE_KEY = 'tdfliperama:language';

/** One value per language. Dictionaries use `Localized<typeof en>` so a missing Portuguese key fails typecheck. */
export type Localized<T> = Record<Language, T>;

/** First visit: Portuguese browsers get Portuguese, everyone else English. */
export function detectLanguage(browserLanguages: readonly string[]): Language {
  for (const tag of browserLanguages) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'pt') return 'pt';
    if (base === 'en') return 'en';
  }
  return 'en';
}

function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'pt';
}

export function getLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    // Storage can be blocked (private mode); fall back to the browser.
  }
  if (typeof navigator === 'undefined') return 'en';
  return detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

/** Keeps `<html lang>` in sync so screen readers and the browser pick the right voice and hyphenation. */
export function applyDocumentLanguage(language: Language = getLanguage()): void {
  document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
}

const listeners = new Set<() => void>();

export function setLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Still switch for this page even if it can't be remembered.
  }
  applyDocumentLanguage(language);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === LANGUAGE_STORAGE_KEY) {
      applyDocumentLanguage();
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage, () => 'en');
}

/** The active language's half of a `Localized` dictionary. */
export function useTranslation<T>(dictionary: Localized<T>): T {
  return dictionary[useLanguage()];
}
