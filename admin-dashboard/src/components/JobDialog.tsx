import { DetailDialog } from '@/components/DetailDialog';
import { t } from '@/i18n';
import { formatDate } from '@/lib/format';
import { EMPLOYMENT_TYPE_LABELS, JOB_STATUS_LABELS, type JobDetail } from '@/types';

export function JobDialog({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <DetailDialog<JobDetail>
      path={`jobs/${id}`}
      title={(job) => job.title}
      description={t('What job seekers read, and the moderation record')}
      onClose={onClose}
      rows={(job) => [
        [t('Company'), job.company.name],
        [t('Status'), [JOB_STATUS_LABELS[job.status], job.is_hidden && t('Taken down')].filter(Boolean).join(' · ')],
        [t('Type'), EMPLOYMENT_TYPE_LABELS[job.employment_type] ?? job.employment_type],
        [t('Place'), job.location],
        [t('Published'), formatDate(job.posted_date) || t('Not yet')],
        [t('Views'), job.views_count],
        [t('Applications'), job.applications_count],
        [t('Moderator note'), job.admin_notes],
        [t('Description'), job.description],
      ]}
    />
  );
}
