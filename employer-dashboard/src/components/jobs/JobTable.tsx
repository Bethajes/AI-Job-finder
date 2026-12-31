'use client';

import Link from 'next/link';
import { useState } from 'react';
import { format } from 'date-fns';
import { MapPin, MoreHorizontal, Pencil, Send, Trash2, Users, XCircle } from 'lucide-react';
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
import { getApiErrorMessage } from '@/lib/api';
import { formatSalary, type OwnJob } from '@/types';

type Action = 'publish' | 'close' | 'delete';

const CONFIRMATIONS: Record<
  Action,
  { title: string; description: string; label: string; done: string }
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

export function JobTable({ jobs }: { jobs: OwnJob[] }) {
  const [pending, setPending] = useState<{ action: Action; job: OwnJob } | null>(null);
  const mutations = { publish: usePublishJob(), close: useCloseJob(), delete: useDeleteJob() };
  const confirmation = pending && CONFIRMATIONS[pending.action];

  async function run() {
    if (!pending) return;
    try {
      await mutations[pending.action].mutateAsync(pending.job.id);
      toast.success(CONFIRMATIONS[pending.action].done);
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
                <TableHead>Job</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Salary</TableHead>
                <TableHead className="text-right">Views</TableHead>
                <TableHead className="text-right">Applicants</TableHead>
                <TableHead>Published</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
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
                      {job.work_arrangement === 'remote' ? 'Remote' : job.location || 'No city'}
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
                    {job.posted_date ? format(new Date(job.posted_date), 'd MMM yyyy') : 'Not yet'}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Actions for ${job.title}`}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/jobs/${job.id}/edit`}>
                            <Pencil /> Edit
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href={`/applicants?job=${job.id}`}>
                            <Users /> Applicants
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {job.status === 'published' ? (
                          <DropdownMenuItem onClick={() => setPending({ action: 'close', job })}>
                            <XCircle /> Close
                          </DropdownMenuItem>
                        ) : (
                          !job.is_hidden && (
                            <DropdownMenuItem
                              onClick={() => setPending({ action: 'publish', job })}
                            >
                              <Send /> {job.status === 'draft' ? 'Publish' : 'Reopen'}
                            </DropdownMenuItem>
                          )
                        )}
                        {job.status === 'draft' && (
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => setPending({ action: 'delete', job })}
                          >
                            <Trash2 /> Delete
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
          title={confirmation.title}
          description={`${pending.job.title}. ${confirmation.description}`}
          confirmLabel={confirmation.label}
          destructive={pending.action === 'delete'}
          onConfirm={run}
        />
      )}
    </>
  );
}
