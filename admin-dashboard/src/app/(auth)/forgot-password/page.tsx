'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { AuthCard } from '@/components/auth/AuthCard';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';
import api, { getApiErrorMessage } from '@/lib/api';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/lib/validations';

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ForgotPasswordValues) {
    try {
      await api.post('/auth/forgot-password', values);
      setSentTo(values.email);
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not send the email. Please try again.')));
    }
  }

  const footer = (
    <Link href="/login" className="font-medium text-primary hover:underline">
      {t('Back to sign in')}
    </Link>
  );

  if (sentTo) {
    return (
      <AuthCard
        title={t('Check your email')}
        description={t('If {sentTo} has a JobFinder account, a link to choose a new password is on its way.', { sentTo })}
        footer={footer}
      />
    );
  }

  return (
    <AuthCard
      title={t('Reset your password')}
      description={t('Enter your email and we will send you a link to choose a new password.')}
      footer={footer}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField id="email" label={t('Email')} error={errors.email?.message}>
          <Input type="email" autoComplete="email" {...register('email')} />
        </FormField>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('Sending…') : t('Send reset link')}
        </Button>
      </form>
    </AuthCard>
  );
}
