'use client';

import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { FormField } from '@/components/FormField';
import { SuggestInput } from '@/components/SuggestInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useReferenceData } from '@/hooks/useCompany';
import { t } from '@/i18n';
import { jobSchema, type JobFormOutput, type JobFormValues } from '@/lib/validations';
import {
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  WORK_ARRANGEMENTS,
  type Job,
} from '@/types';

const CURRENCIES = ['ETB', 'USD', 'EUR', 'GBP'];

function toDateInput(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function defaultsFor(companyId: string, job?: Job): JobFormValues {
  const deadline = job?.application_deadline ? new Date(job.application_deadline) : null;
  return {
    company_id: companyId,
    title: job?.title ?? '',
    description: job?.description ?? '',
    requirements: job?.requirements.join('\n') ?? '',
    responsibilities: job?.responsibilities.join('\n') ?? '',
    questions: job?.questions.join('\n') ?? '',
    employment_type: job?.employment_type ?? 'full-time',
    experience_level: job?.experience_level ?? 'entry',
    education_level: job?.education_level ?? '',
    work_arrangement: job?.work_arrangement ?? 'on-site',
    vacancies: String(job?.vacancies ?? 1),
    location: job?.location ?? '',
    region: job?.region ?? '',
    salary_min: job?.salary_min != null ? String(Math.round(job.salary_min)) : '',
    salary_max: job?.salary_max != null ? String(Math.round(job.salary_max)) : '',
    currency: job?.currency ?? 'ETB',
    // A date that has passed cannot be saved again.
    application_deadline: deadline && deadline > new Date() ? toDateInput(deadline) : '',
    industry: job?.industry ?? '',
    category: job?.category ?? '',
    tags: job?.tags.join(', ') ?? '',
  };
}

/** Keeps a value that this form no longer offers, such as the old "remote" type. */
function withCurrent(options: readonly { value: string; label: string }[], current?: string | null) {
  if (!current || options.some(({ value }) => value === current)) return options;
  return [...options, { value: current, label: current }];
}

interface JobFormProps {
  job?: Job;
  /** A new job starts with the texts of this one. */
  copyOf?: Job;
  companies: { id: string; name: string }[];
  /** One button per way to submit. The first is the main one. */
  actions: { label: string; onSubmit: (values: JobFormOutput) => Promise<void> }[];
}

export function JobForm({ job, copyOf, companies, actions }: JobFormProps) {
  const { data: reference } = useReferenceData();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<JobFormValues, unknown, JobFormOutput>({
    resolver: zodResolver(jobSchema),
    defaultValues: defaultsFor(
      job?.company_id ??
        companies.find(({ id }) => id === copyOf?.company_id)?.id ??
        companies[0]?.id ??
        '',
      job ?? copyOf
    ),
  });

  const deadlinePassed =
    job?.application_deadline && new Date(job.application_deadline) <= new Date();

  function choice(
    name: keyof JobFormValues,
    label: string,
    options: readonly { value: string; label: string }[],
    emptyLabel?: string
  ) {
    return (
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <FormField id={name} label={label} error={errors[name]?.message}>
            <ChoiceSelect
              value={field.value}
              onChange={field.onChange}
              options={options}
              emptyLabel={emptyLabel}
            />
          </FormField>
        )}
      />
    );
  }

  const location = register('location', {
    onChange: (event) => {
      const city = String(event.target.value).trim().toLowerCase();
      const region = reference?.regions.find(({ cities }) =>
        cities.some((name) => name.toLowerCase() === city)
      );
      if (region && getValues('region') !== region.name) setValue('region', region.name);
    },
  });

  return (
    <form
      onSubmit={handleSubmit(actions[0].onSubmit)}
      className="space-y-6"
      noValidate
    >
      <Card>
        <CardHeader>
          <CardTitle>{t('The job')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!job && companies.length > 1 &&
            choice(
              'company_id',
              t('Company'),
              companies.map(({ id, name }) => ({ value: id, label: name }))
            )}
          <FormField id="title" label={t('Job title')} error={errors.title?.message}>
            <Input placeholder={t('Accountant')} {...register('title')} />
          </FormField>
          <FormField id="description" label={t('Description')} error={errors.description?.message}>
            <Textarea
              rows={7}
              placeholder={t('What the person will do, with whom, and what you offer.')}
              {...register('description')}
            />
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              id="requirements"
              label={t('Requirements')}
              optional
              hint={t('One per line')}
              error={errors.requirements?.message}
            >
              <Textarea rows={5} {...register('requirements')} />
            </FormField>
            <FormField
              id="responsibilities"
              label={t('Responsibilities')}
              optional
              hint={t('One per line')}
              error={errors.responsibilities?.message}
            >
              <Textarea rows={5} {...register('responsibilities')} />
            </FormField>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('Type and place')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {choice(
            'employment_type',
            t('Employment type'),
            withCurrent(EMPLOYMENT_TYPES, job?.employment_type)
          )}
          {choice('work_arrangement', t('Where the work happens'), WORK_ARRANGEMENTS)}
          <FormField
            id="location"
            label={t('City')}
            hint={t('Can stay empty for remote work')}
            error={errors.location?.message}
          >
            <SuggestInput
              suggestions={reference?.regions.flatMap(({ cities }) => cities)}
              {...location}
            />
          </FormField>
          <FormField id="region" label={t('Region')} optional error={errors.region?.message}>
            <SuggestInput
              suggestions={reference?.regions.map(({ name }) => name)}
              {...register('region')}
            />
          </FormField>
          {choice('experience_level', t('Experience'), EXPERIENCE_LEVELS)}
          {choice('education_level', t('Education'), EDUCATION_LEVELS, t('Not specified'))}
          <FormField id="vacancies" label={t('Open positions')} error={errors.vacancies?.message}>
            <Input inputMode="numeric" {...register('vacancies')} />
          </FormField>
          <FormField
            id="application_deadline"
            label={t('Last day to apply')}
            optional
            hint={
              deadlinePassed
                ? t('The old deadline has passed. Leave this empty for no deadline.')
                : undefined
            }
            error={errors.application_deadline?.message}
          >
            <Input type="date" {...register('application_deadline')} />
          </FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('Salary')}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t('Per month, before tax. Without numbers, job seekers see "Negotiable".')}
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <FormField id="salary_min" label={t('From')} optional error={errors.salary_min?.message}>
            <Input inputMode="numeric" placeholder="15000" {...register('salary_min')} />
          </FormField>
          <FormField id="salary_max" label={t('To')} optional error={errors.salary_max?.message}>
            <Input inputMode="numeric" placeholder="20000" {...register('salary_max')} />
          </FormField>
          {choice(
            'currency',
            t('Currency'),
            withCurrent(CURRENCIES.map((code) => ({ value: code, label: code })), job?.currency)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('Help people find it')}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <FormField id="category" label={t('Category')} optional error={errors.category?.message}>
            <SuggestInput suggestions={reference?.job_categories} {...register('category')} />
          </FormField>
          <FormField
            id="industry"
            label={t('Industry')}
            optional
            hint={job ? undefined : t("Your company's industry is used if this is empty")}
            error={errors.industry?.message}
          >
            <SuggestInput suggestions={reference?.industries} {...register('industry')} />
          </FormField>
          <div className="md:col-span-2">
            <FormField
              id="tags"
              label={t('Skills')}
              optional
              hint={t('Separate with commas. Job seekers with these skills are alerted.')}
              error={errors.tags?.message}
            >
              <Input placeholder={t('Peachtree, Excel, Tax')} {...register('tags')} />
            </FormField>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('Questions for applicants')}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {t('Everyone who applies must answer them. Ask only what you need to choose.')}
          </p>
        </CardHeader>
        <CardContent>
          <FormField
            id="questions"
            label={t('Your questions')}
            optional
            hint={t('One per line, up to 5')}
            error={errors.questions?.message}
          >
            <Textarea
              rows={5}
              placeholder={t('When can you start?')}
              {...register('questions')}
            />
          </FormField>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        {actions.map((action, index) => (
          <Button
            key={action.label}
            type={index === 0 ? 'submit' : 'button'}
            variant={index === 0 ? 'default' : 'outline'}
            disabled={isSubmitting}
            onClick={index === 0 ? undefined : handleSubmit(action.onSubmit)}
          >
            {isSubmitting && index === 0 ? t('Saving…') : action.label}
          </Button>
        ))}
      </div>
    </form>
  );
}
