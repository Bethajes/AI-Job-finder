import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';

/** Shown instead of an empty list when loading failed. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Card role="alert">
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="font-medium">{t('This could not be loaded')}</p>
        <p className="text-sm text-muted-foreground">{getApiErrorMessage(error)}</p>
        <Button variant="outline" onClick={onRetry}>
          {t('Try again')}
        </Button>
      </CardContent>
    </Card>
  );
}
