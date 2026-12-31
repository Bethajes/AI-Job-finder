'use client';

import { LanguageChoice } from '@/components/LanguageChoice';
import { t } from '@/i18n';

export default function JobNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">{t('This job is no longer available')}</h1>
      <p className="max-w-md text-muted-foreground">
        {t('It was closed or removed, or the link is not complete. Open the JobFinder app to see other jobs.')}
      </p>
      <LanguageChoice />
    </main>
  );
}
