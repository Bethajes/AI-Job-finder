"use client";

/**
 * Texts in the language of the person.
 *
 * The English text is the key, so the code stays readable. TypeScript refuses a
 * text that has no translation in `am.ts`.
 */
import { useSyncExternalStore } from "react";
import { am } from "./am";
import { serverTexts } from "./serverTexts";

export type Text = keyof typeof am;
export type Language = "en" | "am";

export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "am", label: "አማርኛ" },
];

const STORAGE_KEY = "language";
const listeners = new Set<() => void>();

// The server always answers in English. The browser changes it after loading.
let current: Language = "en";

function show(language: Language) {
  current = language;
  document.documentElement.lang = language;
  listeners.forEach((listener) => listener());
}

/** The saved choice, or else the language of the browser. */
export function restoreLanguage() {
  const wanted = localStorage.getItem(STORAGE_KEY) ?? navigator.language;
  show(wanted.startsWith("am") ? "am" : "en");
}

export function setLanguage(language: Language) {
  localStorage.setItem(STORAGE_KEY, language);
  show(language);
}

export function useLanguage(): Language {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => "en"
  );
}

export const isAmharic = () => current === "am";

/** `t('Remove {name}', { name })`. The page is drawn again when the language changes. */
export function t(text: Text, values: Record<string, string | number | undefined> = {}): string {
  const translated: string = current === "am" ? am[text] : text;
  return translated.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ""));
}

/** For texts from the API: places, industries and messages. Others stay as they are. */
export function translate(text: string): string {
  if (current === "en") return text;
  const key = text.replace(/\.$/, "");
  return Object.hasOwn(serverTexts, key) ? serverTexts[key] : text;
}

/** Labels that are read when they are shown, in the language of that moment. */
export function translated<K extends string>(labels: Record<K, Text>): Record<K, string> {
  const result = {} as Record<K, string>;
  for (const key of Object.keys(labels) as K[]) {
    Object.defineProperty(result, key, { enumerable: true, get: () => t(labels[key]) });
  }
  return result;
}
