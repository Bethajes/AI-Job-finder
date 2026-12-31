'use client';

import { Fragment, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { LANGUAGES, restoreLanguage, setLanguage, useLanguage } from '@/i18n';

export function LanguageChoice() {
  const language = useLanguage();
  return (
    <div className="flex justify-center gap-1">
      {LANGUAGES.map(({ value, label }) => (
        <Button
          key={value}
          type="button"
          variant={language === value ? 'secondary' : 'ghost'}
          size="sm"
          lang={value}
          aria-pressed={language === value}
          onClick={() => setLanguage(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}

/** Draws the page again when the language changes. */
export function InLanguage({ children }: { children: React.ReactNode }) {
  const language = useLanguage();
  useEffect(restoreLanguage, []);
  return <Fragment key={language}>{children}</Fragment>;
}
