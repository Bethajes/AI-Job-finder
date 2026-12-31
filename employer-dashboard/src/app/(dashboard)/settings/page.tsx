'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormField } from '@/components/FormField';
import { LanguageChoice } from '@/components/LanguageChoice';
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
import { useAuth } from '@/hooks/useAuth';
import { t } from '@/i18n';
import api, { clearTokens, downloadFile, getApiErrorMessage } from '@/lib/api';
import {
  accountSchema,
  changePasswordSchema,
  type AccountFormValues,
  type ChangePasswordValues,
} from '@/lib/validations';
import type { User } from '@/types';

export default function SettingsPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <AccountCard key={user.id} user={user} />
      <LanguageCard />
      <PasswordCard />
      <SessionCard />
      <DataCard />
      <DeleteAccountCard />
    </div>
  );
}

function AccountCard({ user }: { user: User }) {
  const { setUser } = useAuth();
  const [sending, setSending] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AccountFormValues>({ resolver: zodResolver(accountSchema) });

  useEffect(() => {
    reset({
      first_name: user.first_name,
      last_name: user.last_name,
      phone: user.phone ?? '',
    });
  }, [user, reset]);

  async function onSubmit(values: AccountFormValues) {
    try {
      const res = await api.patch<User>('/users/me', { ...values, phone: values.phone || null });
      setUser(res.data);
      toast.success(t('Account updated'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not save your account')));
    }
  }

  async function resend() {
    setSending(true);
    try {
      await api.post('/auth/resend-verification');
      toast.success(t('Verification email sent'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not send the email')));
    } finally {
      setSending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Account')}</CardTitle>
        <CardDescription>{t('How JobFinder and applicants know you.')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{user.email}</span>
          <Badge variant={user.is_verified ? 'secondary' : 'outline'}>
            {user.is_verified ? t('Verified') : t('Not verified')}
          </Badge>
          {!user.is_verified && (
            <Button variant="link" size="sm" onClick={resend} disabled={sending}>
              {sending ? t('Sending…') : t('Send the verification email again')}
            </Button>
          )}
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField id="first_name" label={t('First name')} error={errors.first_name?.message}>
              <Input autoComplete="given-name" {...register('first_name')} />
            </FormField>
            <FormField id="last_name" label={t('Last name')} error={errors.last_name?.message}>
              <Input autoComplete="family-name" {...register('last_name')} />
            </FormField>
          </div>
          <FormField id="phone" label={t('Phone')} optional error={errors.phone?.message}>
            <Input type="tel" autoComplete="tel" placeholder="0911 234 567" {...register('phone')} />
          </FormField>
          <Button type="submit" disabled={isSubmitting || !isDirty}>
            {isSubmitting ? t('Saving…') : t('Save changes')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function LanguageCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Language')}</CardTitle>
      </CardHeader>
      <CardContent className="flex">
        <LanguageChoice />
      </CardContent>
    </Card>
  );
}

function PasswordCard() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  });

  async function onSubmit({ current_password, new_password }: ChangePasswordValues) {
    try {
      await api.post('/users/me/change-password', { current_password, new_password });
      reset();
      toast.success(t('Password changed. Your other devices were signed out.'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not change the password')));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Password')}</CardTitle>
        <CardDescription>{t('Changing it signs out your other devices.')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            id="current_password"
            label={t('Current password')}
            error={errors.current_password?.message}
          >
            <Input type="password" autoComplete="current-password" {...register('current_password')} />
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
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
          </div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t('Saving…') : t('Change password')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function SessionCard() {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);

  async function logoutEverywhere() {
    try {
      await api.post('/auth/logout-all');
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not sign out your devices')));
      throw error;
    }
    await logout();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Sessions')}</CardTitle>
        <CardDescription>{t('Lost a device? Sign out everywhere.')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => void logout()}>
          {t('Sign out')}
        </Button>
        <Button variant="outline" onClick={() => setOpen(true)}>
          {t('Sign out everywhere')}
        </Button>
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title={t('Sign out everywhere?')}
          description={t('Every device, including this one, will need to sign in again.')}
          confirmLabel={t('Sign out everywhere')}
          onConfirm={logoutEverywhere}
        />
      </CardContent>
    </Card>
  );
}

function DataCard() {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      await downloadFile('/users/me/data', 'jobfinder-my-data.zip');
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not download your data')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Your data')}</CardTitle>
        <CardDescription>
          {t('Get a file with everything that JobFinder keeps about you. It does not hold the data of applicants.')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" onClick={() => void download()} disabled={busy}>
          {busy ? t('Downloading…') : t('Download my data')}
        </Button>
      </CardContent>
    </Card>
  );
}

function DeleteAccountCard() {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');

  if (user?.role !== 'employer') return null;

  async function deleteAccount() {
    try {
      await api.delete('/users/me', { data: { password } });
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not delete the account')));
      throw error;
    }
    clearTokens();
    toast.success(t('Your account was deleted'));
    router.replace('/login');
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Delete account')}</CardTitle>
        <CardDescription>
          {t('Permanently deletes your account, companies, jobs and the applications to them.')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="destructive" onClick={() => setOpen(true)}>
          {t('Delete account')}
        </Button>
        <ConfirmDialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            setPassword('');
          }}
          title={t('Delete your account?')}
          description={t('This cannot be undone. Enter your password to confirm.')}
          confirmLabel={t('Delete for good')}
          destructive
          confirmDisabled={!password}
          onConfirm={deleteAccount}
        >
          <FormField id="delete_password" label={t('Password')}>
            <Input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>
        </ConfirmDialog>
      </CardContent>
    </Card>
  );
}
