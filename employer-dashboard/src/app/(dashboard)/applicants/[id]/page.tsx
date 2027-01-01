'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ArrowLeft, Mail, MapPin, Phone } from 'lucide-react';
import { InterviewCard } from '@/components/applicants/InterviewCard';
import { MessagesCard } from '@/components/applicants/MessagesCard';
import { NotesCard } from '@/components/applicants/NotesCard';
import { ResumeButton } from '@/components/applicants/ResumeButton';
import { StatusActions } from '@/components/applicants/StatusActions';
import { StatusBadge } from '@/components/applicants/StatusBadge';
import { ErrorState } from '@/components/ErrorState';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useApplication, useUpdateApplicationStatus } from '@/hooks/useApplications';
import { t, translate } from '@/i18n';
import { formatDate, formatDateTime, formatInterview, formatMonth } from '@/lib/dates';
import { resolveFileUrl } from '@/lib/api';
import {
  APPLICATION_STATUS_LABELS,
  LANGUAGE_LEVEL_LABELS,
  type ApplicationDetail,
} from '@/types';

export default function ApplicantPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, refetch } = useApplication(id);
  const { mutate } = useUpdateApplicationStatus(id);
  const marked = useRef(false);

  // Reading a new application is the start of the review, and the applicant is told so.
  useEffect(() => {
    if (data?.status === 'applied' && !marked.current) {
      marked.current = true;
      mutate({ status: 'viewed' });
    }
  }, [data?.status, mutate]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/applicants"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> {t('All applicants')}
      </Link>
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data ? (
        <Details application={data} />
      ) : (
        <Skeleton className="h-96 w-full" />
      )}
    </div>
  );
}

function Details({ application }: { application: ApplicationDetail }) {
  const { applicant, job, applicant_profile: profile } = application;

  return (
    <>
      <Card>
        <CardContent className="flex flex-wrap items-start gap-4">
          <Avatar className="size-16">
            {applicant.photo_url && <AvatarImage src={resolveFileUrl(applicant.photo_url)} alt="" />}
            <AvatarFallback>
              {applicant.full_name
                .split(' ')
                .map((part) => part[0])
                .slice(0, 2)
                .join('')}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{applicant.full_name}</h1>
              <StatusBadge status={application.status} />
            </div>
            {applicant.headline && <p>{applicant.headline}</p>}
            <p className="text-sm text-muted-foreground">
                            <Link href={`/jobs/${job.id}/edit`} className="text-primary hover:underline">
                {job.title}
              </Link>
              {' · '}
              {t('applied on {date}', { date: formatDate(application.applied_at) })}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <a href={`mailto:${applicant.email}`} className="inline-flex items-center gap-1 hover:underline">
                <Mail className="size-4" aria-hidden /> {applicant.email}
              </a>
              {application.applicant_phone && (
                <a
                  href={`tel:${application.applicant_phone}`}
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  <Phone className="size-4" aria-hidden /> {application.applicant_phone}
                </a>
              )}
              {applicant.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-4" aria-hidden /> {translate(applicant.location)}
                </span>
              )}
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2">
            <StatusActions application={application} />
            <ResumeButton application={application} />
          </div>
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {application.status === 'interviewed' && <InterviewCard application={application} />}
          <Section title={t('Cover letter')}>
            <p className="whitespace-pre-wrap text-sm">
              {application.cover_letter || t('No cover letter.')}
            </p>
          </Section>
          {application.answers.length > 0 && (
            <Section title={t('Answers to your questions')}>
              <dl className="space-y-4 text-sm">
                {application.answers.map(({ question, answer }) => (
                  <div key={question}>
                    <dt className="font-medium">{question}</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-words">{answer}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}
          <MessagesCard applicationId={application.id} company={job.company_name} />
          {profile?.bio && (
            <Section title={t('About')}>
              <p className="whitespace-pre-wrap text-sm">{profile.bio}</p>
            </Section>
          )}
          {!!profile?.work_experience?.length && (
            <Section title={t('Experience')}>
              <ul className="space-y-4">
                {profile.work_experience.map((entry, index) => (
                  <li key={index} className="text-sm">
                    <p className="font-medium">{entry.job_title}</p>
                    <p className="text-muted-foreground">
                      {entry.company} · {formatMonth(entry.start_date)} –{' '}
                      {entry.end_date ? formatMonth(entry.end_date) : t('now')}
                    </p>
                    {entry.description && (
                      <p className="mt-1 whitespace-pre-wrap">{entry.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {!!profile?.education?.length && (
            <Section title={t('Education')}>
              <ul className="space-y-4">
                {profile.education.map((entry, index) => (
                  <li key={index} className="text-sm">
                    <p className="font-medium">
                      {[entry.degree, entry.field_of_study].filter(Boolean).join(', ')}
                    </p>
                    <p className="text-muted-foreground">
                      {entry.institution}
                      {(entry.start_year || entry.end_year) &&
                        ` · ${[entry.start_year, entry.end_year].filter(Boolean).join(' to ')}`}
                    </p>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <div className="space-y-6">
          {!!profile?.skills?.length && (
            <Section title={t('Skills')}>
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <Badge
                    key={skill}
                    variant={application.matching_skills.includes(skill) ? 'default' : 'secondary'}
                  >
                    {skill}
                  </Badge>
                ))}
              </div>
              {application.matching_skills.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  {t('Skills for the job: {skills}', {
                    skills: application.matching_skills.join(', '),
                  })}
                </p>
              )}
            </Section>
          )}
          {!!profile?.languages?.length && (
            <Section title={t('Languages')}>
              <ul className="space-y-1 text-sm">
                {profile.languages.map(({ name, proficiency }) => (
                  <li key={name} className="flex justify-between gap-2">
                    {translate(name)}
                    <span className="text-muted-foreground">
                      {LANGUAGE_LEVEL_LABELS[proficiency]}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title={t('History')}>
            <ol className="space-y-3 text-sm">
              {application.status_changes.map((change, index) => (
                <li key={index} className="flex justify-between gap-2">
                  {APPLICATION_STATUS_LABELS[change.status]}
                  <time dateTime={change.changed_at} className="text-muted-foreground">
                    {formatDateTime(change.changed_at)}
                  </time>
                </li>
              ))}
            </ol>
            {application.status !== 'interviewed' && application.interview_date && (
              <p className="mt-3 border-t pt-3 text-sm">{t('Interview: {date}', { date: formatInterview(application.interview_date) })}</p>
            )}
          </Section>
          <NotesCard id={application.id} notes={application.employer_notes ?? null} />
        </div>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
