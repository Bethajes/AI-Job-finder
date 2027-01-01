import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n';
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS, type RecruitmentStatistics } from '@/types';

/** How many applications are at each stage, as bars with their number. */
export function PipelineCard({ counts }: { counts: RecruitmentStatistics['applications_by_status'] }) {
  const most = Math.max(1, ...Object.values(counts));
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Where applicants are')}</CardTitle>
        <CardDescription>{t('All applications by status')}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-1">
          {APPLICATION_STATUSES.map((status) => {
            const count = counts[status] ?? 0;
            return (
              <li key={status}>
                <Link
                  href={`/applicants?status=${status}`}
                  className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted"
                >
                  {APPLICATION_STATUS_LABELS[status]}
                  <span
                    aria-hidden
                    className="h-3 rounded-r bg-primary"
                    style={{ width: `${(count / most) * 100}%` }}
                  />
                  <span className="text-right tabular-nums">{count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
