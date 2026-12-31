'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { DailyCount } from '@/types';

const DAY = 24 * 60 * 60 * 1000;

/** The API leaves out days without anything to count. */
function fillDays(counts: DailyCount[]) {
  const byDate = new Map(counts.map(({ date, count }) => [date, count]));
  const today = Date.now();
  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(today - (29 - index) * DAY).toISOString().slice(0, 10);
    return { date: format(new Date(`${date}T00:00:00`), 'd MMM'), count: byDate.get(date) ?? 0 };
  });
}

/** One bar per day for the last 30 days. */
export function DailyChart({
  title,
  unit,
  counts,
}: {
  title: string;
  /** What is counted, in lower case: "new users". */
  unit: string;
  counts?: DailyCount[];
}) {
  if (!counts) return <Skeleton className="h-80 w-full" />;
  const days = fillDays(counts);
  const total = days.reduce((sum, { count }) => sum + count, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {total} {unit} in the last 30 days
        </CardDescription>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="flex h-56 items-center justify-center text-sm text-muted-foreground">
            No {unit} in the last 30 days.
          </p>
        ) : (
          <div role="img" aria-label={`${total} ${unit} in the last 30 days`}>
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
                  name={title}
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
