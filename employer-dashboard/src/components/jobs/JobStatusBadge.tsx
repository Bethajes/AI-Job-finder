import { Badge } from '@/components/ui/badge';
import { t } from '@/i18n';
import { JOB_STATUS_LABELS, type JobStatus } from '@/types';

const statusStyles: Record<JobStatus, string> = {
  draft: 'bg-yellow-100 text-yellow-800',
  published: 'bg-green-100 text-green-800',
  closed: 'bg-slate-200 text-slate-700',
  expired: 'bg-red-100 text-red-800',
};

export function JobStatusBadge({ status, isHidden }: { status: JobStatus; isHidden?: boolean }) {
  if (isHidden) {
    return (
      <Badge variant="secondary" className="bg-red-100 text-red-800">
        {t('Taken down')}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className={statusStyles[status]}>
      {JOB_STATUS_LABELS[status]}
    </Badge>
  );
}
