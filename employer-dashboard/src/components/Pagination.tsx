import { Button } from '@/components/ui/button';

interface PaginationProps {
  data?: { page: number; pages: number; total: number; has_next: boolean; has_previous: boolean };
  onPage: (page: number) => void;
  busy?: boolean;
}

export function Pagination({ data, onPage, busy }: PaginationProps) {
  if (!data || data.pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={!data.has_previous || busy}
        onClick={() => onPage(data.page - 1)}
      >
        Previous
      </Button>
      <span className="text-sm text-muted-foreground">
        Page {data.page} of {data.pages}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={!data.has_next || busy}
        onClick={() => onPage(data.page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
