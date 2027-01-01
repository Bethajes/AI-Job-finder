'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
      <p className="text-sm font-semibold text-primary">404</p>
      <h1 className="mt-2 text-2xl font-bold">{t('Page not found')}</h1>
      <p className="mt-1 max-w-md text-gray-600">
        {t("The page you are looking for doesn't exist or has been moved.")}
      </p>
      <Button asChild className="mt-6">
        <Link href="/dashboard">{t('Back to dashboard')}</Link>
      </Button>
    </div>
  );
}
