'use client';

import { PublicNotFound } from '@/components/public/PublicPage';
import { t } from '@/i18n';

export default function JobNotFound() {
  return (
    <PublicNotFound
      title={t('This job is no longer available')}
      text={t('It was closed or removed, or the link is not complete.')}
    />
  );
}
