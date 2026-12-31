/**
 * Texts in the language of the person.
 *
 * The English text is the key, so the code stays readable. TypeScript refuses a
 * text that has no translation in `am.ts`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { am } from './am';
import { serverTexts } from './serverTexts';

export type Text = keyof typeof am;
export type Language = 'en' | 'am';

export const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'am', label: 'አማርኛ' },
];

const STORAGE_KEY = 'language';

/** Null until it is read from the phone. */
export const useLanguage = create<{ language: Language | null }>(() => ({ language: null }));

export const isAmharic = () => useLanguage.getState().language === 'am';

export async function restoreLanguage(): Promise<void> {
  const saved = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  const device = Intl.DateTimeFormat().resolvedOptions().locale;
  useLanguage.setState({ language: (saved ?? device).startsWith('am') ? 'am' : 'en' });
}

export function setLanguage(language: Language): void {
  useLanguage.setState({ language });
  void AsyncStorage.setItem(STORAGE_KEY, language).catch(() => undefined);
}

/** `t('Remove {name}', { name })`. The screens are drawn again when the language changes. */
export function t(text: Text, values: Record<string, string | number> = {}): string {
  const translated = isAmharic() ? am[text] : text;
  return translated.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
}

/** For texts from the API: places, industries and messages. Others stay as they are. */
export function translate(text: string): string {
  if (!isAmharic()) return text;
  const key = text.replace(/\.$/, '');
  return Object.hasOwn(serverTexts, key) ? serverTexts[key] : text;
}
