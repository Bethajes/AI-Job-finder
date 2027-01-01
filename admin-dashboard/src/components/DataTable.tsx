'use client';

import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Pagination } from '@/components/Pagination';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { useAdminList } from '@/hooks/useAdmin';
import { t } from '@/i18n';

export interface Column<T> {
  header: string;
  /** For a column whose header is only for screen readers. */
  hideHeader?: boolean;
  cell: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  query: ReturnType<typeof useAdminList<T>>;
  columns: Column<T>[];
  emptyTitle: string;
  onPage: (page: number) => void;
}

/** A page of records with its loading, error and empty states. */
export function DataTable<T extends { id: string }>({
  query,
  columns,
  emptyTitle,
  onPage,
}: DataTableProps<T>) {
  const { data, error, refetch, isFetching } = query;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }
  if (!data.items.length) return <EmptyState title={emptyTitle} />;

  return (
    <>
      <Card className="py-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map(({ header, hideHeader, className }) => (
                  <TableHead key={header} className={className}>
                    {hideHeader ? <span className="sr-only">{header}</span> : header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((row) => (
                <TableRow key={row.id}>
                  {columns.map(({ header, cell, className }) => (
                    <TableCell key={header} className={className}>
                      {cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <p className="mt-3 text-sm text-muted-foreground">{t('{total} in total', { total: data.total })}</p>
      <Pagination data={data} busy={isFetching} onPage={onPage} />
    </>
  );
}
