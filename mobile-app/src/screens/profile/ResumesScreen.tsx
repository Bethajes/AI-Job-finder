import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  ErrorCard,
  Loading,
  Screen,
  StateCard,
  confirm,
  showError,
  showMessage,
} from '../../components/common';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import {
  useMakeResume,
  useRemoveResume,
  useResumes,
  useSetDefaultResume,
  useUploadResume,
} from '../../hooks/useProfile';
import { t } from '../../i18n';
import { formatFileSize, pickResume } from '../../services/fileUpload';
import { openResume } from '../../services/openResume';
import { Resume } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';

/** Runs an action and shows the reason when it does not work. */
async function attempt(action: () => Promise<unknown>) {
  try {
    await action();
  } catch (failure) {
    showError(extractErrorMessage(failure));
  }
}

export function ResumesScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useResumes();
  const upload = useUploadResume();
  const make = useMakeResume();
  const setDefault = useSetDefaultResume();
  const remove = useRemoveResume();

  const add = () =>
    attempt(async () => {
      const file = await pickResume();
      if (!file) return;
      await upload.mutateAsync(file);
      showMessage(t('Your CV was added.'));
    });

  const makeFromProfile = () =>
    attempt(async () => {
      await make.mutateAsync(undefined);
      showMessage(t('Your CV is ready. Open it to check it.'));
    });

  const askToRemove = async (resume: Resume) => {
    const confirmed = await confirm({
      title: t('Remove this CV?'),
      message: t('Employers who already received it can still open it.'),
      confirmLabel: t('Remove'),
      destructive: true,
    });
    if (confirmed) await attempt(() => remove.mutateAsync(resume.id));
  };

  return (
    <Screen
      title={t('Your CVs')}
      onRefresh={() => void refetch()}
      isRefreshing={isRefetching}
      footer={<Button title={t('Add a CV')} loading={upload.isPending} onPress={() => void add()} />}
    >
      {isLoading ? <Loading /> : null}
      {error && !data ? (
        <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />
      ) : null}
      {data?.length === 0 ? (
        <StateCard
          icon="document-outline"
          title={t('No CV yet')}
          message={t(
            'Add a PDF or Word file of up to 5 MB, or make a CV from your profile. You can then apply with one tap.',
          )}
        />
      ) : null}
      {data?.map((resume) => (
        <Card key={resume.id} style={styles.card}>
          <Text style={styles.name}>{resume.file_name}</Text>
          <Text style={styles.muted}>
            {[
              resume.is_default && t('Used by default'),
              resume.made_from_profile && t('Made from your profile'),
              formatFileSize(resume.size_bytes),
              t('added {date}', { date: formatDate(resume.created_at) }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <View style={styles.actions}>
            <Button
              title={t('Open')}
              variant="ghost"
              fullWidth={false}
              onPress={() => void attempt(() => openResume(resume))}
            />
            {resume.is_default ? null : (
              <Button
                title={t('Use by default')}
                variant="ghost"
                fullWidth={false}
                onPress={() => void attempt(() => setDefault.mutateAsync(resume.id))}
              />
            )}
            <Button
              title={t('Remove')}
              variant="ghost"
              fullWidth={false}
              onPress={() => void askToRemove(resume)}
            />
          </View>
        </Card>
      ))}
      {data ? (
        <Button
          title={
            data.some((resume) => resume.made_from_profile)
              ? t('Update the CV from my profile')
              : t('Make a CV from my profile')
          }
          variant="outline"
          loading={make.isPending}
          onPress={() => void makeFromProfile()}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs, paddingBottom: spacing.xs },
  name: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.lg },
});
