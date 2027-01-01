'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormField } from '@/components/FormField';
import { AskUs } from '@/components/public/AskUs';
import { PublicPage } from '@/components/public/PublicPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { deleteAccount } from '@/lib/deleteAccount';
import { loginSchema, type LoginFormValues } from '@/lib/validations';

/** The app stores ask for a way to delete an account without the app. */
export function DeleteAccount() {
  const [deleted, setDeleted] = useState(false);
  if (deleted) {
    return (
      <PublicPage>
        <div role="status" className="space-y-4 py-16 text-center">
          <h1 className="text-2xl font-bold">{t('Your account was deleted')}</h1>
          <p className="text-muted-foreground">
            {t('You can close this page and remove the app from your phone.')}
          </p>
        </div>
      </PublicPage>
    );
  }

  return (
    <PublicPage>
      <h1 className="text-2xl font-bold">{t('Delete your JobFinder account')}</h1>
      <p>
        {t('Sign in below to delete your account. It is deleted at once, and this cannot be undone. You do not need the app.')}
      </p>
      <DeleteForm onDeleted={() => setDeleted(true)} />
      <List
        title={t('What is deleted')}
        items={[
          t('Job seekers: your profile, CVs, applications, messages, saved jobs and notifications.'),
          t('Employers: your account, your companies, their jobs and the applications to them.'),
        ]}
      />
      <List
        title={t('What stays')}
        items={[
          t('What you did for a company that somebody else owns, such as its jobs and messages, stays with that company, without your name.'),
          t('Reports that you sent about jobs or messages, without your name.'),
          t('If our team acted on your account, the record of that action.'),
          t('Emails that were already sent, and files that an employer already downloaded.'),
          t('Backup copies, until newer ones replace them.'),
        ]}
      />
      <p className="text-sm text-muted-foreground">
        {t('Do you want to keep a copy? First sign in and choose Download my data in the settings.')}
      </p>
      <AskUs />
    </PublicPage>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold">{title}</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function DeleteForm({ onDeleted }: { onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function confirm() {
    try {
      await deleteAccount(loginSchema.parse(getValues()));
      onDeleted();
    } catch (error) {
      // The dialog closes, so that the email or the password can be corrected.
      toast.error(getApiErrorMessage(error, t('Could not delete the account')));
    }
  }

  return (
    <form
      onSubmit={handleSubmit(() => setAsking(true))}
      className="space-y-4 rounded-xl border p-4"
      noValidate
    >
      <FormField id="email" label={t('Email')} error={errors.email?.message}>
        <Input type="email" autoComplete="email" {...register('email')} />
      </FormField>
      <FormField id="password" label={t('Password')} error={errors.password?.message}>
        <Input type="password" autoComplete="current-password" {...register('password')} />
      </FormField>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" variant="destructive">
          {t('Delete account')}
        </Button>
        <Link href="/forgot-password" className="text-sm text-primary hover:underline">
          {t('Forgot your password?')}
        </Link>
      </div>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t('Delete your account?')}
        description={t('Everything in the list below is deleted for good. This cannot be undone.')}
        confirmLabel={t('Delete for good')}
        destructive
        onConfirm={confirm}
      />
    </form>
  );
}
