import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';

interface StatTileProps {
  label: string;
  value: number | string;
  detail?: string;
  href?: string;
}

export function StatTile({ label, value, detail, href }: StatTileProps) {
  const card = (
    <Card className={href ? 'h-full transition-shadow hover:shadow-md' : 'h-full'}>
      <CardContent>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 text-3xl font-semibold">
          {typeof value === 'number' ? value.toLocaleString('en') : value}
        </p>
        {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{card}</Link> : card;
}
