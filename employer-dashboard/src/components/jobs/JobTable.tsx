'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Copy, Link2, MapPin, MoreHorizontal, Pencil, Send, Trash2, Users, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { JobStatusBadge } from '@/components/jobs/JobStatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useCloseJob, useDeleteJob, usePublishJob } from '@/hooks/useJobs';
import { t, translate, type Text } from '@/i18n';
import { formatDate } from '@/lib/dates';
import { getApiErrorMessage } from '@/lib/api';
import { publicJobPath } from '@/lib/publicJob';
import { formatSalary, type OwnJob } from '@/types';

type Action = 'publish' | 'close' | 'delete';

const CONFIRMATIONS: Record<
  Action,
  { title: Text; description: Text; label: Text; done: Text }
> = {
  publish: {
    title: 'Publish this job?',
    description: 'Job seekers can see it and apply right away.',
    label: 'Publish',
    done: 'Job published',
  },
  close: {
    title: 'Close this job?',
    description:
      'It disappears from the search and nobody can apply. You keep the applicants and can reopen it later.',
    label: 'Close job',
    done: 'Job closed',
  },
  delete: {
    title: 'Delete this draft?',
    description: 'The draft is removed for good.',
    label: 'Delete draft',
    done: 'Draft deleted',
  },
};

async function copyLink(jobId: string) {
  const link = window.location.origin + publicJobPath(jobId);
  try {
    await navigator.clipboard.writeText(link);
    toast.success(t('Link copied. Anyone can open it.'));
  } catch {
    // Some browsers refuse. The person can still copy it by hand.
    toast(link, { duration: 10_000 });
  }
}

export function JobTable({ jobs }: { jobs: OwnJob[] }) {
  const [pending, setPending] = useState<{ action: Action; job: OwnJob } | null>(null);
  const mutations = { publish: usePublishJob(), close: useCloseJob(), delete: useDeleteJob() };
  const confirmation = pending && CONFIRMATIONS[pending.action];

  async function run() {
    if (!pending) return;
    try {
      await mutations[pending.action].mutateAsync(pending.job.id);
      toast.success(t(CONFIRMATIONS[pending.action].done));
    } catch (error) {
      toast.error(getApiErrorMessage(error));
      throw error;
    }
  }

  return (
    <>
      <Card className="py-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Job')}</TableHead>
                <TableHead>{t('Status')}</TableHead>
                <TableHead>{t('Salary')}</TableHead>
                <TableHead className="text-right">{t('Views')}</TableHead>
                <TableHead className="text-right">{t('Applicants')}</TableHead>
                <TableHead>{t('Published')}</TableHead>
                <TableHead>
                  <span className="sr-only">{t('Actions')}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((job) => (
                <TableRow key={job.id}>
                  <TableCell className="max-w-72">
                    <Link
                      href={`/jobs/${job.id}/edit`}
                      className="block truncate font-medium hover:underline"
                    >
                      {job.title}
                    </Link>
                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <MapPin className="size-3" aria-hidden />
                      {job.work_arrangement === 'remote' ? t('Remote') : (job.location && translate(job.location)) || t('No city')}
                      {' · '}
                      {job.company.name}
                    </p>
                  </TableCell>
                  <TableCell>
                    <JobStatusBadge status={job.status} isHidden={job.is_hidden} />
                  </TableCell>
                  <TableCell>{formatSalary(job)}</TableCell>
                  <TableCell className="text-right tabular-nums">{job.views_count}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Link
                      href={`/applicants?job=${job.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {job.applications_count}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(job.posted_date) || t('Not yet')}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t('Actions for {title}', { title: job.title })}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/jobs/${job.id}/edit`}>
                            <Pencil /> {t('Edit')}
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/applicants?job=${job.id}`}>
                            <Users /> {t('Applicants')}
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/jobs/new?copy=${job.id}`}>
                            <Copy /> {t('Use for a new job')}
                          </Link>
                        </DropdownMenuItem>
                        {job.status === 'published' && !job.is_hidden && (
                          <DropdownMenuItem onClick={() => void copyLink(job.id)}>
                            <Link2 /> {t('Copy link to share')}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        {job.status === 'published' ? (
                          <DropdownMenuItem onClick={() => setPending({ action: 'close', job })}>
                            <XCircle /> {t('Close')}
                          </DropdownMenuItem>
                        ) : (
                          !job.is_hidden && (
                            <DropdownMenuItem
                              onClick={() => setPending({ action: 'publish', job })}
                            >
                              <Send /> {job.status === 'draft' ? t('Publish') : t('Reopen')}
                            </DropdownMenuItem>
                          )
                        )}
                        {job.status === 'draft' && (
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setPending({ action: 'delete', job })}
                          >
                            <Trash2 /> {t('Delete')}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pending && confirmation && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setPending(null)}
          title={t(confirmation.title)}
          description={`${pending.job.title}. ${t(confirmation.description)}`}
          confirmLabel={t(confirmation.label)}
          destructive={pending.action === 'delete'}
          onConfirm={run}
        />
      )}
    </>
  );
}
