'use client';

import { BadgeCheck, Briefcase } from 'lucide-react';
import { LanguageChoice } from '@/components/LanguageChoice';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { t, translate } from '@/i18n';
import { resolveFileUrl } from '@/lib/api';
import { formatDateInEthiopia } from '@/lib/dates';
import {
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  WORK_ARRANGEMENTS,
  formatSalary,
  type Job,
} from '@/types';

const labelOf = (options: { value: string; label: string }[], value?: string | null) =>
  options.find((option) => option.value === value)?.label;

/** A job for people who got a link, with or without the app. */
export function PublicJob({ job }: { job: Job }) {
  const place = [job.location, job.region]
    .filter((part) => part != null)
    .map(translate)
    .join(', ');
  const facts = [
    [t('Salary'), formatSalary(job)],
    [t('City'), job.is_remote ? null : place],
    [t('Where the work happens'), labelOf(WORK_ARRANGEMENTS, job.work_arrangement)],
    [t('Employment type'), labelOf(EMPLOYMENT_TYPES, job.employment_type)],
    [t('Experience'), labelOf(EXPERIENCE_LEVELS, job.experience_level)],
    [t('Education'), labelOf(EDUCATION_LEVELS, job.education_level)],
    [t('Industry'), job.industry && translate(job.industry)],
    [t('Open positions'), job.vacancies > 1 ? String(job.vacancies) : null],
    [t('Apply before'), formatDateInEthiopia(job.application_deadline)],
  ].filter(([, value]) => value);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Briefcase className="size-4" aria-hidden />
          </span>
          JobFinder
        </span>
        <LanguageChoice />
      </header>

      <main className="space-y-6">
        <Card>
          <CardContent className="space-y-6">
            <div className="flex items-start gap-4">
              <Avatar className="size-14 rounded-lg after:rounded-lg">
                {job.company.logo_url && (
                  <AvatarImage
                    src={resolveFileUrl(job.company.logo_url)}
                    alt=""
                    className="rounded-lg"
                  />
                )}
                <AvatarFallback className="rounded-lg">{job.company.name[0]}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{job.title}</h1>
                <p className="text-muted-foreground">{job.company.name}</p>
                {job.company.is_verified && (
                  <p className="flex items-center gap-1 text-sm font-medium text-primary">
                    <BadgeCheck className="size-4" aria-hidden /> {t('Verified company')}
                  </p>
                )}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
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
      </main>
    </div>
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
