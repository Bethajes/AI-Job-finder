'use client';

import { t } from '@/i18n';
import { SUPPORT_EMAIL } from '@/lib/config';

/** Nothing until there is an address that somebody answers. */
export function AskUs() {
  if (!SUPPORT_EMAIL) return null;
  return (
    <p className="text-sm text-muted-foreground">
      {t('Do you need more help? Write to')}{' '}
      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-primary hover:underline">
        {SUPPORT_EMAIL}
      </a>
    </p>
  );
}
