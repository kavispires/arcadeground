import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectLanguage, getLanguage, LANGUAGE_STORAGE_KEY, setLanguage } from './i18n';

afterEach(() => localStorage.clear());

describe('detectLanguage', () => {
  it('picks Portuguese for any Portuguese browser locale', () => {
    expect(detectLanguage(['pt-BR'])).toBe('pt');
    expect(detectLanguage(['pt'])).toBe('pt');
    expect(detectLanguage(['fr-FR', 'pt-PT', 'en'])).toBe('pt');
  });

  it('falls back to English', () => {
    expect(detectLanguage(['en-US', 'pt-BR'])).toBe('en');
    expect(detectLanguage(['de-DE'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
  });
});

describe('language choice', () => {
  it('follows the browser until the player picks one', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR']);
    expect(getLanguage()).toBe('pt');

    setLanguage('en');
    expect(getLanguage()).toBe('en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  });

  it('marks the document language', () => {
    setLanguage('pt');
    expect(document.documentElement.lang).toBe('pt-BR');
    setLanguage('en');
    expect(document.documentElement.lang).toBe('en');
  });
});
