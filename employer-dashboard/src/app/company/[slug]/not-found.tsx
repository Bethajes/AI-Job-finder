'use client';

import { PublicNotFound } from '@/components/public/PublicPage';
import { t } from '@/i18n';

export default function CompanyNotFound() {
  return (
    <PublicNotFound
      title={t('This company is not available')}
      text={t('It was removed, or the link is not complete.')}
    />
  );
}
