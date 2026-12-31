import { zodResolver } from '@hookform/resolvers/zod';
import Constants from 'expo-constants';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, Text } from 'react-native';

import { authApi } from '../../api';
import {
  Button,
  Card,
  ErrorCard,
  FormError,
  FormField,
  Loading,
  Screen,
  SectionTitle,
  Sheet,
  confirm,
  showError,
  showMessage,
} from '../../components/common';
import { SwitchRow } from '../../components/profile/SwitchRow';
import { colors, fontSize, spacing } from '../../constants/theme';
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from '../../hooks/useNotifications';
import { useAuthStore } from '../../store';
import { NotificationPreferences } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { changePasswordSchema, deleteAccountSchema } from '../../utils/validators';

const PREFERENCES: { name: keyof NotificationPreferences; label: string; detail: string }[] = [
  {
    name: 'application_updates',
    label: 'Your applications',
    detail: 'When an employer takes a step',
  },
  { name: 'new_jobs', label: 'New jobs', detail: 'Jobs that fit your profile' },
  { name: 'marketing', label: 'News from JobFinder', detail: 'Tips and new features' },
];

export function SettingsScreen() {
  const endSession = useAuthStore((state) => state.endSession);
  const [sheet, setSheet] = useState<'password' | 'delete' | null>(null);

  const signOutEverywhere = async () => {
    const confirmed = await confirm({
      title: 'Sign out everywhere?',
      message: 'You will have to sign in again on every phone and computer.',
      confirmLabel: 'Sign out',
    });
    if (!confirmed) return;
    try {
      await authApi.logoutEverywhere();
      await endSession();
    } catch (failure) {
      showError(extractErrorMessage(failure));
    }
  };

  return (
    <Screen title="Settings">
      <SectionTitle>Tell me about</SectionTitle>
      <Preferences />

      <SectionTitle>Security</SectionTitle>
      <Button title="Change password" variant="outline" onPress={() => setSheet('password')} />
      <Button
        title="Sign out everywhere"
        variant="outline"
        onPress={() => void signOutEverywhere()}
      />
      <Button title="Delete account" variant="danger" onPress={() => setSheet('delete')} />
      <Text style={styles.version}>JobFinder {Constants.expoConfig?.version}</Text>

      {sheet === 'password' ? <PasswordSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'delete' ? <DeleteSheet onClose={() => setSheet(null)} /> : null}
    </Screen>
  );
}

function Preferences() {
  const { data, isLoading, error, refetch } = useNotificationPreferences();
  const update = useUpdateNotificationPreferences();
  if (isLoading) return <Loading />;
  if (!data) return <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />;
  // Shows the choice at once, and the old one again if it could not be saved.
  const shown = update.isPending ? { ...data, ...update.variables } : data;
  return (
    <Card>
      {PREFERENCES.map(({ name, label, detail }) => (
        <SwitchRow
          key={name}
          label={label}
          detail={detail}
          value={shown[name]}
          disabled={update.isPending}
          onChange={(value) =>
            update.mutate(
              { [name]: value },
              { onError: (failure) => showError(extractErrorMessage(failure)) },
            )
          }
        />
      ))}
    </Card>
  );
}

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: '', new_password: '' },
  });

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      await authApi.changePassword(values);
      onClose();
      showMessage('Your password was changed.');
    } catch (failure) {
      setError(extractErrorMessage(failure));
    }
  });

  return (
    <Sheet
      visible
      title="Change password"
      onClose={onClose}
      footer={
        <Button
          title="Change password"
          loading={formState.isSubmitting}
          onPress={() => void submit()}
          style={styles.fill}
        />
      }
    >
      <FormField
        control={control}
        name="current_password"
        label="Current password"
        secureTextEntry
        autoComplete="current-password"
      />
      <FormField
        control={control}
        name="new_password"
        label="New password"
        hint="At least 8 characters. Other devices will be signed out."
        secureTextEntry
        autoComplete="new-password"
      />
      <FormError message={error} />
    </Sheet>
  );
}

function DeleteSheet({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const endSession = useAuthStore((state) => state.endSession);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: '' },
  });

  const submit = handleSubmit(async ({ password }) => {
    setError(null);
    try {
      await authApi.deleteAccount(password);
      onClose();
      await endSession();
      showMessage('Your account was deleted.');
    } catch (failure) {
      setError(extractErrorMessage(failure));
    }
  });

  return (
    <Sheet
      visible
      title="Delete account"
      onClose={onClose}
      footer={
        <Button
          title="Delete my account"
          variant="danger"
          loading={formState.isSubmitting}
          onPress={() => void submit()}
          style={styles.fill}
        />
      }
    >
      <Text style={styles.warning}>
        You will not be able to sign in any more. You cannot undo this.
      </Text>
      <FormField
        control={control}
        name="password"
        label="Your password"
        secureTextEntry
        autoComplete="current-password"
      />
      <FormError message={error} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  warning: { marginBottom: spacing.md, fontSize: fontSize.md, lineHeight: 22, color: colors.text },
  version: { textAlign: 'center', fontSize: fontSize.sm, color: colors.textMuted },
});
