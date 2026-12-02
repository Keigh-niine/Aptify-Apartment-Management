export const TRANSLATION_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "fil", name: "Filipino" },
] as const;

export type TranslationLanguageCode = (typeof TRANSLATION_LANGUAGES)[number]["code"];

export function isTranslationLanguageCode(value: string): value is TranslationLanguageCode {
  return TRANSLATION_LANGUAGES.some((language) => language.code === value);
}

export const MAX_TRANSLATION_LENGTH = 5_000;
