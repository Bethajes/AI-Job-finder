'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { CompanyProfileForm } from '@/components/company/CompanyProfileForm';
import { InvitationsBanner } from '@/components/company/InvitationsBanner';
import { LogoCard } from '@/components/company/LogoCard';
import { TeamCard } from '@/components/company/TeamCard';
import { VerificationCard } from '@/components/company/VerificationCard';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import {
  useCreateCompany,
  useMyCompanies,
  useUpdateCompany,
  type CompanyPayload,
} from '@/hooks/useCompany';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { publicCompanyPath } from '@/lib/publicJob';
import type { CompanyProfile } from '@/types';

export default function CompanyProfilePage() {
  const { data: companies, isPending, error, refetch } = useMyCompanies();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (isPending) return <Skeleton className="mx-auto h-96 w-full max-w-3xl" />;

  const company = companies.find(({ id }) => id === selectedId) ?? companies[0];
  const showNewForm = adding || !company;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <InvitationsBanner />
      <div className="flex flex-wrap items-center gap-2">
        {companies.length > 1 &&
          companies.map(({ id, name }) => (
            <Button
              key={id}
              variant={!showNewForm && id === company?.id ? 'default' : 'outline'}
              onClick={() => {
                setSelectedId(id);
                setAdding(false);
              }}
            >
              {name}
            </Button>
          ))}
        {company && (
          <Button variant="ghost" onClick={() => setAdding(!adding)}>
            {adding ? t('Cancel') : (<><Plus /> {t('Add another company')}</>)}
          </Button>
        )}
      </div>

      {showNewForm ? (
        <NewCompany
          onCreated={(created) => {
            setSelectedId(created.id);
            setAdding(false);
          }}
        />
      ) : (
        <CompanyEditor key={company.id} company={company} />
      )}
    </div>
  );
}

function NewCompany({ onCreated }: { onCreated: (company: CompanyProfile) => void }) {
  const create = useCreateCompany();

  async function onSubmit(payload: CompanyPayload) {
    try {
      const company = await create.mutateAsync(payload);
      toast.success(t('Company created. You can post jobs now.'));
      onCreated(company);
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not create the company')));
    }
  }

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">{t('Add your company')}</h1>
        <p className="text-sm text-muted-foreground">
          {t('Job seekers see this next to every job you post.')}
        </p>
      </div>
      <CompanyProfileForm submitLabel={t('Create company')} onSubmit={onSubmit} />
    </>
  );
}

function CompanyEditor({ company }: { company: CompanyProfile }) {
  const { user } = useAuth();
  const update = useUpdateCompany(company.id);

  async function onSubmit(payload: CompanyPayload) {
    try {
      await update.mutateAsync(payload);
      toast.success(t('Company updated'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not save the company')));
    }
  }

  if (!company.is_active) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="font-medium">{t('{name} is suspended', { name: company.name })}</p>
          <p className="text-sm text-muted-foreground">
            {t('Its jobs are hidden and it cannot be edited. Contact JobFinder support.')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Link
        href={publicCompanyPath(company.slug)}
        target="_blank"
        className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        {t('See the public page')} <ExternalLink className="size-4" aria-hidden />
      </Link>
      <LogoCard company={company} />
      <CompanyProfileForm company={company} submitLabel={t('Save changes')} onSubmit={onSubmit} />
      <TeamCard company={company} />
      {company.owner_id === user?.id && (
        <VerificationCard key={company.verification_status} company={company} />
      )}
    </>
  );
}
