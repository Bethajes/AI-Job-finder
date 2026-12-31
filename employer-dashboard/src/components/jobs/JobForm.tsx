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
  companies: { id: string; name: string }[];
  /** One button per way to submit. The first is the main one. */
  actions: { label: string; onSubmit: (values: JobFormOutput) => Promise<void> }[];
}

export function JobForm({ job, companies, actions }: JobFormProps) {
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
    defaultValues: defaultsFor(job?.company_id ?? companies[0]?.id ?? '', job),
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
          <CardTitle>The job</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!job && companies.length > 1 &&
            choice(
              'company_id',
              'Company',
              companies.map(({ id, name }) => ({ value: id, label: name }))
            )}
          <FormField id="title" label="Job title" error={errors.title?.message}>
            <Input placeholder="Accountant" {...register('title')} />
          </FormField>
          <FormField id="description" label="Description" error={errors.description?.message}>
            <Textarea
              rows={7}
              placeholder="What the person will do, with whom, and what you offer."
              {...register('description')}
            />
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              id="requirements"
              label="Requirements"
              optional
              hint="One per line"
              error={errors.requirements?.message}
            >
              <Textarea rows={5} {...register('requirements')} />
            </FormField>
            <FormField
              id="responsibilities"
              label="Responsibilities"
              optional
              hint="One per line"
              error={errors.responsibilities?.message}
            >
              <Textarea rows={5} {...register('responsibilities')} />
            </FormField>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Type and place</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {choice(
            'employment_type',
            'Employment type',
            withCurrent(EMPLOYMENT_TYPES, job?.employment_type)
          )}
          {choice('work_arrangement', 'Where the work happens', WORK_ARRANGEMENTS)}
          <FormField
            id="location"
            label="City"
            hint="Can stay empty for remote work"
            error={errors.location?.message}
          >
            <SuggestInput
              suggestions={reference?.regions.flatMap(({ cities }) => cities)}
              {...location}
            />
          </FormField>
          <FormField id="region" label="Region" optional error={errors.region?.message}>
            <SuggestInput
              suggestions={reference?.regions.map(({ name }) => name)}
              {...register('region')}
            />
          </FormField>
          {choice('experience_level', 'Experience', EXPERIENCE_LEVELS)}
          {choice('education_level', 'Education', EDUCATION_LEVELS, 'Not specified')}
          <FormField id="vacancies" label="Open positions" error={errors.vacancies?.message}>
            <Input inputMode="numeric" {...register('vacancies')} />
          </FormField>
          <FormField
            id="application_deadline"
            label="Last day to apply"
            optional
            hint={
              deadlinePassed
                ? 'The old deadline has passed. Leave this empty for no deadline.'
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
          <CardTitle>Salary</CardTitle>
          <p className="text-sm text-muted-foreground">
            Per month, before tax. Without numbers, job seekers see &quot;Negotiable&quot;.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <FormField id="salary_min" label="From" optional error={errors.salary_min?.message}>
            <Input inputMode="numeric" placeholder="15000" {...register('salary_min')} />
          </FormField>
          <FormField id="salary_max" label="To" optional error={errors.salary_max?.message}>
            <Input inputMode="numeric" placeholder="20000" {...register('salary_max')} />
          </FormField>
          {choice(
            'currency',
            'Currency',
            withCurrent(CURRENCIES.map((code) => ({ value: code, label: code })), job?.currency)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Help people find it</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <FormField id="category" label="Category" optional error={errors.category?.message}>
            <SuggestInput suggestions={reference?.job_categories} {...register('category')} />
          </FormField>
          <FormField
            id="industry"
            label="Industry"
            optional
            hint={job ? undefined : "Your company's industry is used if this is empty"}
            error={errors.industry?.message}
          >
            <SuggestInput suggestions={reference?.industries} {...register('industry')} />
          </FormField>
          <div className="md:col-span-2">
            <FormField
              id="tags"
              label="Skills"
              optional
              hint="Separate with commas. Job seekers with these skills are alerted."
              error={errors.tags?.message}
            >
              <Input placeholder="Peachtree, Excel, Tax" {...register('tags')} />
            </FormField>
          </div>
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
            {isSubmitting && index === 0 ? 'Saving…' : action.label}
          </Button>
        ))}
      </div>
    </form>
  );
}
