import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { t, translate } from '@/i18n';

/** Counts per group as bars with their number, largest first. */
export function BreakdownCard({
  title,
  counts,
  labels,
}: {
  title: string;
  counts: Record<string, number>;
  labels?: Record<string, string>;
}) {
  const rows = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .sort(([, a], [, b]) => b - a);
  const most = rows[0]?.[1] ?? 1;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <ul className="space-y-2 text-sm">
            {rows.map(([key, count]) => (
              <li key={key} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-2">
                <span className="truncate">{labels?.[key] ?? translate(key)}</span>
                <span
                  aria-hidden
                  className="h-3 rounded-r bg-primary"
                  style={{ width: `${(count / most) * 100}%` }}
                />
                <span className="text-right tabular-nums">{count.toLocaleString('en')}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">{t('Nothing to show yet.')}</p>
        )}
      </CardContent>
    </Card>
  );
}
