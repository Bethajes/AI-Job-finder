'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { AuthCard } from '@/components/auth/AuthCard';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { safeNextPath } from '@/lib/navigation';
import { loginSchema, type LoginFormValues } from '@/lib/validations';

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const { login } = useAuth();
  const searchParams = useSearchParams();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginFormValues) {
    try {
      await login(values.email, values.password, safeNextPath(searchParams.get('next')));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not sign in. Please try again.')));
    }
  }

  return (
    <AuthCard
      title={t('Employer sign in')}
      description={t('Sign in to manage your jobs and applicants.')}
      footer={
        <div className="space-y-2 text-center">
          <p>
            {t('New to JobFinder?')}{' '}
            <Link href="/register" className="font-medium text-primary hover:underline">
              {t('Create an employer account')}
            </Link>
          </p>
          <p>
            {t('Looking for a job?')}{' '}
            <Link href="/job" className="font-medium text-primary hover:underline">
              {t('See all open jobs')}
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField id="email" label={t('Email')} error={errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@company.et" {...register('email')} />
        </FormField>
        <FormField id="password" label={t('Password')} error={errors.password?.message}>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </FormField>
        <div className="text-right">
          <Link href="/forgot-password" className="text-sm text-primary hover:underline">
            {t('Forgot your password?')}
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('Signing in…') : t('Sign in')}
        </Button>
      </form>
    </AuthCard>
  );
}
