'use client';

import Link from 'next/link';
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
import { registerSchema, type RegisterFormValues } from '@/lib/validations';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { first_name: '', last_name: '', email: '', phone: '', password: '' },
  });

  async function onSubmit(values: RegisterFormValues) {
    try {
      await registerUser({ ...values, phone: values.phone || undefined });
      toast.success(t('Account created. Check your email to verify your address.'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not create the account. Please try again.')));
    }
  }

  return (
    <AuthCard
      title={t('Create an employer account')}
      description={t('Post jobs and review applicants across Ethiopia.')}
      footer={
        <p>
          {t('Already have an account?')}{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            {t('Sign in')}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="first_name" label={t('First name')} error={errors.first_name?.message}>
            <Input autoComplete="given-name" {...register('first_name')} />
          </FormField>
          <FormField id="last_name" label={t('Last name')} error={errors.last_name?.message}>
            <Input autoComplete="family-name" {...register('last_name')} />
          </FormField>
        </div>
        <FormField id="email" label={t('Work email')} error={errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@company.et" {...register('email')} />
        </FormField>
        <FormField id="phone" label={t('Phone')} optional error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" placeholder="0911 234 567" {...register('phone')} />
        </FormField>
        <FormField
          id="password"
          label={t('Password')}
          error={errors.password?.message}
          hint={t('At least 8 characters.')}
        >
          <Input type="password" autoComplete="new-password" {...register('password')} />
        </FormField>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('Creating account…') : t('Create account')}
        </Button>
      </form>
    </AuthCard>
  );
}
