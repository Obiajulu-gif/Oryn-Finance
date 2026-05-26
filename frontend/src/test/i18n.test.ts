import { describe, expect, it } from 'vitest';
import { languages, translate } from '@/lib/i18n-resources';

describe('i18n', () => {
  it('exposes supported languages', () => {
    expect(languages.map((language) => language.code)).toEqual(['en', 'es', 'fr']);
  });

  it('translates shared navigation labels', () => {
    expect(translate('es', 'nav.markets')).toBe('Mercados');
    expect(translate('fr', 'nav.markets')).toBe('Marches');
  });

  it('interpolates translated strings', () => {
    expect(translate('en', 'markets.count', { count: 12 })).toBe('Browse and trade on 12 prediction markets');
  });

  it('falls back to English or the key', () => {
    expect(translate('es', 'home.hero.exploreMarkets')).toBe('Explorar mercados');
    expect(translate('fr', 'unknown.key')).toBe('unknown.key');
  });
});
