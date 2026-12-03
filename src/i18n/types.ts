export type Lang = 'ru' | 'kk' | 'en';

export const LANGS: Lang[] = ['ru', 'kk', 'en'];

/** A string available in every interface language. */
export type L10n = Record<Lang, string>;
