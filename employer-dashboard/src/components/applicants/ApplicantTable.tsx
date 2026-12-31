import Link from 'next/link';
import { format } from 'date-fns';
import { StatusBadge } from '@/components/applicants/StatusBadge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Application } from '@/types';

export function ApplicantTable({ applications }: { applications: Application[] }) {
  return (
    <Card className="py-0">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Applicant</TableHead>
              <TableHead>Job</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {applications.map(({ id, applicant, job, applied_at, status }) => (
              <TableRow key={id}>
                <TableCell className="max-w-64">
                  <Link
                    href={`/applicants/${id}`}
                    className="block truncate font-medium hover:underline"
                  >
                    {applicant.full_name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {[applicant.headline, applicant.location].filter(Boolean).join(' · ') ||
                      applicant.email}
                  </p>
                </TableCell>
                <TableCell className="max-w-56 truncate">{job.title}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {format(new Date(applied_at), 'd MMM yyyy')}
                </TableCell>
                <TableCell>
                  <StatusBadge status={status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
