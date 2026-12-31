import { Badge } from '@/components/ui/badge';
import { APPLICATION_STATUS_LABELS, type ApplicationStatus } from '@/types';

const statusStyles: Record<ApplicationStatus, string> = {
  applied: 'bg-blue-100 text-blue-800',
  viewed: 'bg-indigo-100 text-indigo-800',
  shortlisted: 'bg-purple-100 text-purple-800',
  interviewed: 'bg-amber-100 text-amber-800',
  offered: 'bg-teal-100 text-teal-800',
  hired: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  withdrawn: 'bg-slate-200 text-slate-700',
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <Badge variant="secondary" className={statusStyles[status]}>
      {APPLICATION_STATUS_LABELS[status]}
    </Badge>
  );
}
