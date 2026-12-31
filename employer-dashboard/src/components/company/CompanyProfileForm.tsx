'use client';

import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/components/FormField';
import { SuggestInput } from '@/components/SuggestInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useReferenceData, type CompanyPayload } from '@/hooks/useCompany';
import { t } from '@/i18n';
import {
  COMPANY_SIZES,
  companyProfileSchema,
  type CompanyProfileFormValues,
} from '@/lib/validations';
import type { CompanyProfile } from '@/types';

interface CompanyProfileFormProps {
  company?: CompanyProfile;
  submitLabel: string;
  onSubmit: (payload: CompanyPayload) => Promise<void>;
}

export function CompanyProfileForm({ company, submitLabel, onSubmit }: CompanyProfileFormProps) {
  const { data: reference } = useReferenceData();
  const cities = reference?.regions.flatMap((region) => region.cities);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CompanyProfileFormValues>({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: {
      name: company?.name ?? '',
      description: company?.description ?? '',
      industry: company?.industry ?? '',
      company_size: company?.company_size ?? '',
      website: company?.website ?? '',
      city: company?.city ?? '',
      country: company ? (company.country ?? '') : 'Ethiopia',
      address: company?.address ?? '',
    },
  });

  // An emptied field is sent as null, which clears it.
  const submit = handleSubmit((values) =>
    onSubmit(
      Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, value || null])
      ) as unknown as CompanyPayload
    )
  );

  return (
    <form onSubmit={submit} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>{t('Company details')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <FormField
            id="name"
            label={t('Company name')}
            error={errors.name?.message}
            hint={
              company?.is_verified
                ? t('Changing the name of a verified company starts a new review.')
                : undefined
            }
          >
            <Input {...register('name')} />
          </FormField>
          <FormField
            id="description"
            label={t('About the company')}
            optional
            error={errors.description?.message}
          >
            <Textarea
              rows={5}
              placeholder={t('What you do, how many people work with you, and why people like it.')}
              {...register('description')}
            />
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField id="industry" label={t('Industry')} optional error={errors.industry?.message}>
              <SuggestInput suggestions={reference?.industries} {...register('industry')} />
            </FormField>
            <Controller
              control={control}
              name="company_size"
              render={({ field }) => (
                <FormField id="company_size" label={t('Employees')} optional>
                  <SizeSelect value={field.value} onChange={field.onChange} />
                </FormField>
              )}
            />
            <FormField id="website" label={t('Website')} optional error={errors.website?.message}>
              <Input inputMode="url" placeholder="company.et" {...register('website')} />
            </FormField>
            <FormField id="city" label={t('City')} optional error={errors.city?.message}>
              <SuggestInput suggestions={cities} {...register('city')} />
            </FormField>
            <FormField id="country" label={t('Country')} optional error={errors.country?.message}>
              <Input {...register('country')} />
            </FormField>
            <FormField id="address" label={t('Address')} optional error={errors.address?.message}>
              <Input placeholder={t('Bole Road, near…')} {...register('address')} />
            </FormField>
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t('Saving…') : submitLabel}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}

function SizeSelect({
  value,
  onChange,
  ...props
}: {
  value?: string;
  onChange: (value: string) => void;
} & Record<string, unknown>) {
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger className="w-full" {...props}>
        <SelectValue placeholder={t('Choose a size')} />
      </SelectTrigger>
      <SelectContent>
        {COMPANY_SIZES.map((size) => (
          <SelectItem key={size} value={size}>
            {size}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
