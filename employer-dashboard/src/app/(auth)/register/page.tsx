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
      toast.success('Account created. Check your email to verify your address.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not create the account. Please try again.'));
    }
  }

  return (
    <AuthCard
      title="Create an employer account"
      description="Post jobs and review applicants across Ethiopia."
      footer={
        <p>
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="first_name" label="First name" error={errors.first_name?.message}>
            <Input autoComplete="given-name" {...register('first_name')} />
          </FormField>
          <FormField id="last_name" label="Last name" error={errors.last_name?.message}>
            <Input autoComplete="family-name" {...register('last_name')} />
          </FormField>
        </div>
        <FormField id="email" label="Work email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="you@company.et" {...register('email')} />
        </FormField>
        <FormField id="phone" label="Phone" optional error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" placeholder="0911 234 567" {...register('phone')} />
        </FormField>
        <FormField
          id="password"
          label="Password"
          error={errors.password?.message}
          hint="At least 8 characters."
        >
          <Input type="password" autoComplete="new-password" {...register('password')} />
        </FormField>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthCard>
  );
}
