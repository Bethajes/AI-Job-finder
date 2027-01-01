'use client';

import { useAbout } from '@/hooks/useAbout';
import { t } from '@/i18n';

/** Nothing until there is an address that somebody answers. */
export function AskUs() {
  const email = useAbout().data?.support_email;
  if (!email) return null;
  return (
    <p className="text-sm text-muted-foreground">
      {t('Do you need more help? Write to')}{' '}
      <a href={`mailto:${email}`} className="font-medium text-primary hover:underline">
        {email}
      </a>
    </p>
  );
}
