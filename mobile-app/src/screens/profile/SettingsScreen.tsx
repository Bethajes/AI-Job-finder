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
import { EMPLOYER_APP_URL } from '../../config';
import { LegalLinks } from '../../components/AcceptTerms';
import { LanguageChoice } from '../../components/LanguageChoice';
import { SwitchRow } from '../../components/profile/SwitchRow';
import { colors, fontSize, spacing } from '../../constants/theme';
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from '../../hooks/useNotifications';
import { useAbout } from '../../hooks/useAbout';
import { t, Text as Phrase } from '../../i18n';
import { openMyData } from '../../services/openFile';
import { useAuthStore } from '../../store';
import { NotificationPreferences } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { openPage } from '../../utils/openPage';
import { changePasswordSchema, deleteAccountSchema } from '../../utils/validators';

const PREFERENCES: { name: keyof NotificationPreferences; label: Phrase; detail: Phrase }[] = [
  {
    name: 'application_updates',
    label: 'Your applications',
    detail: 'Steps and messages from employers, and interviews',
  },
  { name: 'new_jobs', label: 'New jobs', detail: 'Jobs that fit your profile, a saved search or a company you follow, and saved jobs that close soon' },
  { name: 'marketing', label: 'News from JobFinder', detail: 'Tips and new features' },
];

export function SettingsScreen() {
  const endSession = useAuthStore((state) => state.endSession);
  const { data: about } = useAbout();
  const [sheet, setSheet] = useState<'password' | 'delete' | null>(null);

  const [isDownloading, setIsDownloading] = useState(false);

  const downloadMyData = async () => {
    setIsDownloading(true);
    try {
      await openMyData();
    } catch (failure) {
      showError(extractErrorMessage(failure));
    } finally {
      setIsDownloading(false);
    }
  };

  const signOutEverywhere = async () => {
    const confirmed = await confirm({
      title: t('Sign out everywhere?'),
      message: t('You will have to sign in again on every phone and computer.'),
      confirmLabel: t('Sign out'),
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
    <Screen title={t('Settings')}>
      <SectionTitle>{t('Tell me about')}</SectionTitle>
      <Preferences />

      <SectionTitle>{t('Language')}</SectionTitle>
      <LanguageChoice />

      <SectionTitle>{t('Security')}</SectionTitle>
      <Button title={t('Change password')} variant="outline" onPress={() => setSheet('password')} />
      <Button
        title={t('Sign out everywhere')}
        variant="outline"
        onPress={() => void signOutEverywhere()}
      />

      <SectionTitle>{t('Your data')}</SectionTitle>
      <Text style={styles.note}>
        {t('Get a file with everything that JobFinder keeps about you, and your CVs.')}
      </Text>
      <Button
        title={t('Download my data')}
        variant="outline"
        loading={isDownloading}
        onPress={() => void downloadMyData()}
      />
      <Button title={t('Delete account')} variant="danger" onPress={() => setSheet('delete')} />
      <SectionTitle>{t('Help')}</SectionTitle>
      <Button
        title={t('Open the help page')}
        variant="outline"
        onPress={() => openPage(`${EMPLOYER_APP_URL}/help`)}
      />
      {about?.support_email ? (
        <Button
          title={t('Write to us')}
          variant="outline"
          onPress={() => openPage(`mailto:${about.support_email}`)}
        />
      ) : null}
      <LegalLinks about={about} />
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
          label={t(label)}
          detail={t(detail)}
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
      showMessage(t('Your password was changed.'));
    } catch (failure) {
      setError(extractErrorMessage(failure));
    }
  });

  return (
    <Sheet
      visible
      title={t('Change password')}
      onClose={onClose}
      footer={
        <Button
          title={t('Change password')}
          loading={formState.isSubmitting}
          onPress={() => void submit()}
          style={styles.fill}
        />
      }
    >
      <FormField
        control={control}
        name="current_password"
        label={t('Current password')}
        secureTextEntry
        autoComplete="current-password"
      />
      <FormField
        control={control}
        name="new_password"
        label={t('New password')}
        hint={t('At least 8 characters. Other devices will be signed out.')}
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
      showMessage(t('Your account was deleted.'));
    } catch (failure) {
      setError(extractErrorMessage(failure));
    }
  });

  return (
    <Sheet
      visible
      title={t('Delete account')}
      onClose={onClose}
      footer={
        <Button
          title={t('Delete my account')}
          variant="danger"
          loading={formState.isSubmitting}
          onPress={() => void submit()}
          style={styles.fill}
        />
      }
    >
      <Text style={styles.warning}>
        {t('You will not be able to sign in any more. You cannot undo this.')}
      </Text>
      <FormField
        control={control}
        name="password"
        label={t('Your password')}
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
  note: { fontSize: fontSize.sm, lineHeight: 20, color: colors.textMuted },
  version: { textAlign: 'center', fontSize: fontSize.sm, color: colors.textMuted },
});
