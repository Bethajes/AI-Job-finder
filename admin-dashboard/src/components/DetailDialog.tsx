'use client';

import { ErrorState } from '@/components/ErrorState';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminItem } from '@/hooks/useAdmin';
import { t } from '@/i18n';

type Row = [label: string, value: React.ReactNode];

interface DetailDialogProps<T> {
  /** Path of the record below /admin. */
  path: string;
  title: (item: T) => string;
  description: string;
  rows: (item: T) => Row[];
  onClose: () => void;
}

/** Loads one record and lists its details. */
export function DetailDialog<T>({ path, title, description, rows, onClose }: DetailDialogProps<T>) {
  const { data, error, refetch } = useAdminItem<T>(path);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{data ? title(data) : t('Loading…')}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : data ? (
          <DetailRows rows={rows(data)} />
        ) : (
          <Skeleton className="h-48 w-full" />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Rows without a value are left out. */
export function DetailRows({ rows }: { rows: Row[] }) {
  return (
    <dl className="divide-y text-sm">
      {rows
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([label, value]) => (
          <div key={label} className="grid grid-cols-[9rem_1fr] gap-3 py-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 whitespace-pre-wrap break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
