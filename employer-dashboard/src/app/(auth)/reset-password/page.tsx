'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { AuthCard } from '@/components/auth/AuthCard';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';
import api, { clearTokens, getApiErrorMessage } from '@/lib/api';
import { resetPasswordSchema, type ResetPasswordValues } from '@/lib/validations';

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const token = useSearchParams().get('token');
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { new_password: '', confirm_password: '' },
  });

  async function onSubmit(values: ResetPasswordValues) {
    try {
      await api.post('/auth/reset-password', { token, new_password: values.new_password });
      clearTokens();
      setDone(true);
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not change the password. Please try again.')));
    }
  }

  if (done) {
    // The same link is emailed to job seekers, who sign in on the mobile app.
    return (
      <AuthCard
        title={t('Password changed')}
        description={t('Every device was signed out. Sign in again with your new password, here or in the JobFinder app.')}
        footer={
          <Link href="/login" className="font-medium text-primary hover:underline">
            {t('Employer sign in')}
          </Link>
        }
      />
    );
  }

  if (!token) {
    return (
      <AuthCard
        title={t('This link is incomplete')}
        description={t('Open the link from your email again, or ask for a new one.')}
        footer={
          <Link href="/forgot-password" className="font-medium text-primary hover:underline">
            {t('Send a new link')}
          </Link>
        }
      />
    );
  }

  return (
    <AuthCard title={t('Choose a new password')} description={t('Use at least 8 characters.')}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField id="new_password" label={t('New password')} error={errors.new_password?.message}>
          <Input type="password" autoComplete="new-password" {...register('new_password')} />
        </FormField>
        <FormField
          id="confirm_password"
          label={t('Repeat new password')}
          error={errors.confirm_password?.message}
        >
          <Input type="password" autoComplete="new-password" {...register('confirm_password')} />
        </FormField>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('Saving…') : t('Change password')}
        </Button>
      </form>
    </AuthCard>
  );
}
