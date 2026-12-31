'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <h2 className="text-2xl font-bold mb-2">{t('Something went wrong')}</h2>
      <p className="text-gray-600 mb-1 max-w-md">
        {t('This page could not be shown. Try again, or come back in a few minutes.')}
      </p>
      {error.digest && (
        <p className="mb-4 text-xs text-muted-foreground">{t('Ref: {digest}', { digest: error.digest })}</p>
      )}
      <div className="flex gap-3">
        <Button onClick={reset}>{t('Try again')}</Button>
        <Button variant="outline" onClick={() => router.push('/')}>
          {t('Go home')}
        </Button>
      </div>
    </div>
  );
}
