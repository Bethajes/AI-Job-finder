'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { CompanyAvatar } from '@/components/public/PublicPage';
import { t, translate } from '@/i18n';
import { formatDateInEthiopia } from '@/lib/dates';
import { publicJobPath } from '@/lib/publicJob';
import {
  EMPLOYMENT_TYPES,
  WORK_ARRANGEMENTS,
  formatSalary,
  labelOf,
  type JobSearchItem,
} from '@/types';

export function JobCard({ job }: { job: JobSearchItem }) {
  const facts = [
    job.is_remote ? null : job.location && translate(job.location),
    labelOf(WORK_ARRANGEMENTS, job.work_arrangement),
    labelOf(EMPLOYMENT_TYPES, job.employment_type),
  ].filter(Boolean);
  const deadline = formatDateInEthiopia(job.application_deadline);
  return (
    <li>
      <Link
        href={publicJobPath(job.id)}
        prefetch={false}
        className="flex items-start gap-3 rounded-xl border bg-card p-4 hover:border-primary focus-visible:border-primary"
      >
        <CompanyAvatar company={job.company} className="size-11" />
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-semibold [overflow-wrap:anywhere]">{job.title}</span>
            {job.is_featured && <Badge variant="secondary">{t('Featured')}</Badge>}
          </span>
          <span className="block text-sm text-muted-foreground">{job.company.name}</span>
          <span className="block text-sm">{facts.join(' · ')}</span>
          <span className="block text-sm font-medium">{formatSalary(job)}</span>
          {deadline && (
            <span className="block text-xs text-muted-foreground">
              {t('Apply before')} {deadline}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
