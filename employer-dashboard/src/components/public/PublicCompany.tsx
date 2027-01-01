'use client';

import { JobCard } from '@/components/public/JobCard';
import { CompanyAvatar, Facts, PublicPage, VerifiedCompany } from '@/components/public/PublicPage';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { t, translate } from '@/i18n';
import type { JobSearchPage, PublicCompanyProfile } from '@/types';

export function PublicCompany({
  company,
  jobs,
}: {
  company: PublicCompanyProfile;
  jobs: JobSearchPage;
}) {
  return (
    <PublicPage>
      <Card>
        <CardContent className="space-y-6">
          <div className="flex items-start gap-4">
            <CompanyAvatar company={company} className="size-14" />
            <div className="min-w-0 space-y-1">
              <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">{company.name}</h1>
              {company.is_verified && <VerifiedCompany />}
            </div>
          </div>
          <Facts
            facts={[
              [t('Industry'), company.industry && translate(company.industry)],
              [t('City'), company.city && translate(company.city)],
              [t('Employees'), company.company_size],
              [
                t('Website'),
                company.website && (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-primary hover:underline"
                  >
                    {company.website.replace(/^https?:\/\/(www\.)?|\/$/g, '')}
                  </a>
                ),
              ],
            ]}
          />
          <div className="space-y-3 border-t pt-6 md:hidden">
            <Button asChild size="lg" className="w-full">
              <a href={`jobfinder://companies/${encodeURIComponent(company.slug)}`}>
                {t('Open in the JobFinder app')}
              </a>
            </Button>
            <p className="text-sm text-muted-foreground">
              {t('In the app you can follow the company and hear about its new jobs.')}
            </p>
          </div>
        </CardContent>
      </Card>

      {company.description && (
        <section className="space-y-2">
          <h2 className="font-semibold">{t('About the company')}</h2>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{company.description}</p>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold">{t('Open jobs')}</h2>
        {jobs.items.length > 0 ? (
          <ul className="space-y-3">
            {jobs.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t('This company has no open jobs now.')}</p>
        )}
        {jobs.has_next && (
          <p className="text-sm text-muted-foreground">
            {t('These are the newest {count} jobs.', { count: jobs.items.length })}
          </p>
        )}
      </section>
    </PublicPage>
  );
}
