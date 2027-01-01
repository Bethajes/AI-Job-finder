'use client';

import Link from 'next/link';
import { CompanyAvatar, Facts, PublicPage, VerifiedCompany } from '@/components/public/PublicPage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { t, translate } from '@/i18n';
import { formatDateInEthiopia } from '@/lib/dates';
import { publicCompanyPath } from '@/lib/publicJob';
import {
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  WORK_ARRANGEMENTS,
  formatSalary,
  labelOf,
  type Job,
} from '@/types';

/** A job for people who got a link, with or without the app. */
export function PublicJob({ job }: { job: Job }) {
  // Addis Ababa is a city and a region.
  const place = [...new Set([job.location, job.region])]
    .filter((part) => part != null)
    .map(translate)
    .join(', ');
  const facts: [string, React.ReactNode][] = [
    [t('Salary'), formatSalary(job)],
    [t('City'), job.is_remote ? null : place],
    [t('Where the work happens'), labelOf(WORK_ARRANGEMENTS, job.work_arrangement)],
    [t('Employment type'), labelOf(EMPLOYMENT_TYPES, job.employment_type)],
    [t('Experience'), labelOf(EXPERIENCE_LEVELS, job.experience_level)],
    [t('Education'), labelOf(EDUCATION_LEVELS, job.education_level)],
    [t('Industry'), job.industry && translate(job.industry)],
    [t('Open positions'), job.vacancies > 1 ? String(job.vacancies) : null],
    [t('Apply before'), formatDateInEthiopia(job.application_deadline)],
  ];

  return (
    <PublicPage>
        <Card>
          <CardContent className="space-y-6">
            <div className="flex items-start gap-4">
              <CompanyAvatar company={job.company} className="size-14" />
              <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{job.title}</h1>
                <Link
                  href={publicCompanyPath(job.company.slug)}
                  className="text-primary hover:underline"
                >
                  {job.company.name}
                </Link>
                {job.company.is_verified && <VerifiedCompany />}
              </div>
            </div>
            <Facts facts={facts} />
            {job.is_open ? (
              <div className="space-y-3 border-t pt-6">
                <Button asChild size="lg" className="w-full md:hidden">
                  <a href={`jobfinder://jobs/${job.id}`}>{t('Open in the JobFinder app')}</a>
                </Button>
                <p className="text-sm text-muted-foreground">
                  {t('You apply in the JobFinder app on your phone.')}
                </p>
              </div>
            ) : (
              <p className="border-t pt-6 text-sm font-medium">
                {t('This job no longer accepts applications.')}
              </p>
            )}
          </CardContent>
        </Card>

        <section className="space-y-2">
          <h2 className="font-semibold">{t('Description')}</h2>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{job.description}</p>
        </section>
        <Points title={t('Responsibilities')} items={job.responsibilities} />
        <Points title={t('Requirements')} items={job.requirements} />
        {job.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {job.tags.map((tag) => (
              <Badge key={tag} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
        )}
        <p className="rounded-lg border bg-muted p-4 text-sm">
          {t('Be careful with anyone who asks you to pay for a job, an interview or training.')}
        </p>
        <Link href="/job" className="inline-block font-medium text-primary hover:underline">
          {t('See all open jobs')}
        </Link>
    </PublicPage>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <ul className="list-disc space-y-1 pl-5 [overflow-wrap:anywhere]">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
