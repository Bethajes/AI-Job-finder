import { DetailDialog } from '@/components/DetailDialog';
import { formatDate, humanize } from '@/lib/format';
import { JOB_STATUS_LABELS, type JobDetail } from '@/types';

export function JobDialog({ id, onClose }: { id: string; onClose: () => void }) {
  return (
    <DetailDialog<JobDetail>
      path={`jobs/${id}`}
      title={(job) => job.title}
      description="What job seekers read, and the moderation record"
      onClose={onClose}
      rows={(job) => [
        ['Company', job.company.name],
        ['Status', JOB_STATUS_LABELS[job.status] + (job.is_hidden ? ', taken down' : '')],
        ['Type', humanize(job.employment_type)],
        ['Place', job.location],
        ['Published', formatDate(job.posted_date) || 'Not yet'],
        ['Views', job.views_count],
        ['Applications', job.applications_count],
        ['Moderator note', job.admin_notes],
        ['Description', job.description],
      ]}
    />
  );
}
