import { Building2 } from 'lucide-react';
import { resolveFileUrl } from '@/lib/api';
import { cn } from '@/lib/utils';

export function CompanyLogo({ url, className }: { url?: string | null; className?: string }) {
  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-muted-foreground',
        className
      )}
    >
      {url ? (
        // Already small and in WebP; the image optimiser would add nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={resolveFileUrl(url)} alt="" className="size-full object-contain" />
      ) : (
        <Building2 className="size-1/2" aria-hidden />
      )}
    </span>
  );
}
