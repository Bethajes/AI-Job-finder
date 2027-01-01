'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { t } from '@/i18n';
import { formatDay } from '@/lib/dates';

const DAY = 24 * 60 * 60 * 1000;

/** The API leaves out days without applications. */
function fillDays(counts: { date: string; count: number }[]) {
  const byDate = new Map(counts.map(({ date, count }) => [date, count]));
  const today = Date.now();
  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(today - (29 - index) * DAY).toISOString().slice(0, 10);
    return { date: formatDay(`${date}T00:00:00`), count: byDate.get(date) ?? 0 };
  });
}

export function ApplicationsChart({ counts }: { counts: { date: string; count: number }[] }) {
  const days = fillDays(counts);
  const total = days.reduce((sum, { count }) => sum + count, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Applications per day')}</CardTitle>
        <CardDescription>{t('{total} in the last 30 days', { total })}</CardDescription>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="flex h-56 items-center justify-center text-sm text-muted-foreground">
            {t('No applications in the last 30 days.')}
          </p>
        ) : (
          <div role="img" aria-label={t('{total} applications in the last 30 days', { total })}>
            <ResponsiveContainer width="100%" height={224}>
              <BarChart data={days} margin={{ top: 4, right: 0, bottom: 0, left: -28 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={32}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip cursor={{ fill: 'var(--muted)' }} />
                <Bar
                  dataKey="count"
                  name={t('Applications')}
                  fill="var(--primary)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={16}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
