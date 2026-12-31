import { Badge } from '@/components/ui/badge';

const TONES = {
  good: 'bg-green-100 text-green-800',
  waiting: 'bg-amber-100 text-amber-900',
  bad: 'bg-red-100 text-red-800',
  neutral: 'bg-slate-200 text-slate-700',
};

export function StatusPill({
  tone,
  children,
}: {
  tone: keyof typeof TONES;
  children: React.ReactNode;
}) {
  return (
    <Badge variant="secondary" className={TONES[tone]}>
      {children}
    </Badge>
  );
}
