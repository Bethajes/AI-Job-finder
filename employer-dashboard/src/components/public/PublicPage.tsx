'use client';

import Link from 'next/link';
import { BadgeCheck, Briefcase } from 'lucide-react';
import { LanguageChoice } from '@/components/LanguageChoice';
import { LegalLinks } from '@/components/LegalLinks';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { t } from '@/i18n';
import { resolveFileUrl } from '@/lib/api';
import type { CompanyBrief } from '@/types';

/** The frame of the pages that need no account. */
export function PublicPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/job" className="flex items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Briefcase className="size-4" aria-hidden />
          </span>
          JobFinder
        </Link>
        <LanguageChoice />
      </header>
      <main className="space-y-6">{children}</main>
      <footer className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t pt-4 text-sm text-muted-foreground">
        <p>
          {t('Are you hiring?')}{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            {t('Go to the employer dashboard')}
          </Link>
        </p>
        <Link href="/help" className="font-medium text-primary hover:underline">
          {t('Help')}
        </Link>
        <LegalLinks />
      </footer>
    </div>
  );
}

export function CompanyAvatar({ company, className }: { company: CompanyBrief; className: string }) {
  return (
    <Avatar className={`rounded-lg after:rounded-lg ${className}`}>
      {company.logo_url && (
        <AvatarImage src={resolveFileUrl(company.logo_url)} alt="" className="rounded-lg" />
      )}
      <AvatarFallback className="rounded-lg">{company.name[0]}</AvatarFallback>
    </Avatar>
  );
}

export function VerifiedCompany() {
  return (
    <p className="flex items-center gap-1 text-sm font-medium text-primary">
      <BadgeCheck className="size-4" aria-hidden /> {t('Verified company')}
    </p>
  );
}

/** Label and value pairs. Those without a value are left out. */
export function Facts({ facts }: { facts: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
      {facts
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function PublicNotFound({ title, text }: { title: string; text: string }) {
  return (
    <PublicPage>
      <div className="space-y-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-muted-foreground">{text}</p>
        <Button asChild>
          <Link href="/job">{t('See all open jobs')}</Link>
        </Button>
      </div>
    </PublicPage>
  );
}
