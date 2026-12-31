'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { ArrowLeft, Mail, MapPin, Phone } from 'lucide-react';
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
import { resolveFileUrl } from '@/lib/api';
import { APPLICATION_STATUS_LABELS, type ApplicationDetail } from '@/types';

const month = (value: string) => format(new Date(`${value}-01T00:00:00`), 'MMM yyyy');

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
        <ArrowLeft className="size-4" aria-hidden /> All applicants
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
              Applied for{' '}
              <Link href={`/jobs/${job.id}/edit`} className="text-primary hover:underline">
                {job.title}
              </Link>{' '}
              on {format(new Date(application.applied_at), 'd MMMM yyyy')}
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
                  <MapPin className="size-4" aria-hidden /> {applicant.location}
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
          <Section title="Cover letter">
            <p className="whitespace-pre-wrap text-sm">
              {application.cover_letter || 'No cover letter.'}
            </p>
          </Section>
          {profile?.bio && (
            <Section title="About">
              <p className="whitespace-pre-wrap text-sm">{profile.bio}</p>
            </Section>
          )}
          {!!profile?.work_experience?.length && (
            <Section title="Experience">
              <ul className="space-y-4">
                {profile.work_experience.map((entry, index) => (
                  <li key={index} className="text-sm">
                    <p className="font-medium">{entry.job_title}</p>
                    <p className="text-muted-foreground">
                      {entry.company} · {month(entry.start_date)} to{' '}
                      {entry.end_date ? month(entry.end_date) : 'now'}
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
            <Section title="Education">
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
            <Section title="Skills">
              <div className="flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <Badge key={skill} variant="secondary">
                    {skill}
                  </Badge>
                ))}
              </div>
            </Section>
          )}
          {!!profile?.languages?.length && (
            <Section title="Languages">
              <ul className="space-y-1 text-sm">
                {profile.languages.map(({ name, proficiency }) => (
                  <li key={name} className="flex justify-between gap-2">
                    {name}
                    <span className="text-muted-foreground">{proficiency}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title="History">
            <ol className="space-y-3 text-sm">
              {application.status_changes.map((change, index) => (
                <li key={index} className="flex justify-between gap-2">
                  {APPLICATION_STATUS_LABELS[change.status]}
                  <time dateTime={change.changed_at} className="text-muted-foreground">
                    {format(new Date(change.changed_at), 'd MMM, HH:mm')}
                  </time>
                </li>
              ))}
            </ol>
            {application.interview_date && (
              <p className="mt-3 border-t pt-3 text-sm">
                Interview: {format(new Date(application.interview_date), 'EEE d MMM yyyy, HH:mm')}
              </p>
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
