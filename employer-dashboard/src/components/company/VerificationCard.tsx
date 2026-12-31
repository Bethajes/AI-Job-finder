'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { FormField } from '@/components/FormField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useRequestVerification } from '@/hooks/useCompany';
import { t, type Text } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { verificationSchema, type VerificationFormValues } from '@/lib/validations';
import type { CompanyProfile, VerificationStatus } from '@/types';

const STATES: Record<VerificationStatus, { label: Text; text: Text }> = {
  unverified: {
    label: 'Not verified',
    text: 'Verified companies show a badge on every job, which helps job seekers trust them.',
  },
  pending: {
    label: 'In review',
    text: 'We are checking your details. You will get an email with the result.',
  },
  approved: { label: 'Verified', text: 'Your jobs show the verified badge.' },
  rejected: {
    label: 'Not approved',
    text: 'We could not confirm your company. Correct the details and send them again.',
  },
};

export function VerificationCard({ company }: { company: CompanyProfile }) {
  const request = useRequestVerification(company.id);
  const state = STATES[company.verification_status];
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VerificationFormValues>({
    resolver: zodResolver(verificationSchema),
    defaultValues: {
      registration_number: company.registration_number ?? '',
      note: company.verification_note ?? '',
    },
  });

  async function onSubmit(values: VerificationFormValues) {
    try {
      await request.mutateAsync({ ...values, note: values.note || null });
      toast.success(t('Sent for review'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not send the request')));
    }
  }

  const canRequest = ['unverified', 'rejected'].includes(company.verification_status);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {t('Verification')}
          <Badge variant={company.is_verified ? 'default' : 'secondary'}>{t(state.label)}</Badge>
        </CardTitle>
        <CardDescription>{t(state.text)}</CardDescription>
      </CardHeader>
      {(canRequest || company.verification_feedback) && (
        <CardContent className="space-y-4">
          {company.verification_feedback && (
            <p className="rounded-lg bg-muted p-3 text-sm">{t('Message from the reviewer: {verification_feedback}', { verification_feedback: company.verification_feedback })}</p>
          )}
          {canRequest && (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <FormField
                id="registration_number"
                label={t('Business registration number')}
                error={errors.registration_number?.message}
                hint={t('Only JobFinder administrators see it.')}
              >
                <Input {...register('registration_number')} />
              </FormField>
              <FormField id="note" label={t('Message')} optional error={errors.note?.message}>
                <Textarea
                  rows={3}
                  placeholder={t('Anything that helps us confirm your company.')}
                  {...register('note')}
                />
              </FormField>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t('Sending…') : t('Ask for verification')}
              </Button>
            </form>
          )}
        </CardContent>
      )}
    </Card>
  );
}
