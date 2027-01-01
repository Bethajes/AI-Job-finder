'use client';

import { useRef } from 'react';
import toast from 'react-hot-toast';
import { CompanyLogo } from '@/components/company/CompanyLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useCompanyLogo } from '@/hooks/useCompany';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import type { CompanyProfile } from '@/types';

const MAX_BYTES = 5 * 1024 * 1024;

export function LogoCard({ company }: { company: CompanyProfile }) {
  const input = useRef<HTMLInputElement>(null);
  const logo = useCompanyLogo(company.id);

  async function change(file: File | null) {
    if (file && file.size > MAX_BYTES) {
      toast.error(t('The image is larger than 5 MB'));
      return;
    }
    try {
      await logo.mutateAsync(file);
      toast.success(file ? t('Logo updated') : t('Logo removed'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not change the logo')));
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4">
        <CompanyLogo url={company.logo_url} className="size-16" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{company.name}</p>
          <p className="text-sm text-muted-foreground">
            {t('Profile {percent}% complete', { percent: company.profile_completeness ?? 0 })}
          </p>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label={t('Logo image')}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ''; // choosing the same file again must work
            if (file) void change(file);
          }}
        />
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={logo.isPending}
            onClick={() => input.current?.click()}
          >
            {logo.isPending ? t('Working…') : company.logo_url ? t('Change logo') : t('Add logo')}
          </Button>
          {company.logo_url && (
            <Button variant="ghost" disabled={logo.isPending} onClick={() => void change(null)}>
              {t('Remove')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
