import { Badge } from '@/components/ui/badge';
import { t } from '@/i18n';
import type { Application } from '@/types';

/** Whether the applicant said that they will come to the interview. */
export function ConfirmedBadge({ application }: { application: Application }) {
  const { interview_date: date, interview_confirmed_at: confirmed } = application;
  if (confirmed) {
    return (
      <Badge variant="secondary" className="bg-green-100 text-green-800">
        {t('Confirmed')}
      </Badge>
    );
  }
  // Afterwards nobody can confirm any more.
  if (!date || new Date(date) < new Date()) return null;
  return <Badge variant="secondary">{t('Not confirmed yet')}</Badge>;
}
