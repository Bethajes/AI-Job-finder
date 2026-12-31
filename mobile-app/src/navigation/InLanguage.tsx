import React from 'react';

import { useLanguage } from '../i18n';

/** Draws a screen again when the language changes. The person stays on it. */
export function InLanguage({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  return <React.Fragment key={language}>{children}</React.Fragment>;
}
