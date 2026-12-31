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
  useRemoveResume,
  useResumes,
  useSetDefaultResume,
  useUploadResume,
} from '../../hooks/useProfile';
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
  const setDefault = useSetDefaultResume();
  const remove = useRemoveResume();

  const add = () =>
    attempt(async () => {
      const file = await pickResume();
      if (!file) return;
      await upload.mutateAsync(file);
      showMessage('Your CV was added.');
    });

  const askToRemove = async (resume: Resume) => {
    const confirmed = await confirm({
      title: 'Remove this CV?',
      message: 'Employers who already received it can still open it.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (confirmed) await attempt(() => remove.mutateAsync(resume.id));
  };

  return (
    <Screen
      title="Your CVs"
      onRefresh={() => void refetch()}
      isRefreshing={isRefetching}
      footer={<Button title="Add a CV" loading={upload.isPending} onPress={() => void add()} />}
    >
      {isLoading ? <Loading /> : null}
      {error && !data ? (
        <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />
      ) : null}
      {data?.length === 0 ? (
        <StateCard
          icon="document-outline"
          title="No CV yet"
          message="Add a PDF or Word file of up to 5 MB. You can then apply with one tap."
        />
      ) : null}
      {data?.map((resume) => (
        <Card key={resume.id} style={styles.card}>
          <Text style={styles.name}>{resume.file_name}</Text>
          <Text style={styles.muted}>
            {[
              resume.is_default && 'Used by default',
              formatFileSize(resume.size_bytes),
              `added ${formatDate(resume.created_at)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <View style={styles.actions}>
            <Button
              title="Open"
              variant="ghost"
              fullWidth={false}
              onPress={() => void attempt(() => openResume(resume))}
            />
            {resume.is_default ? null : (
              <Button
                title="Use by default"
                variant="ghost"
                fullWidth={false}
                onPress={() => void attempt(() => setDefault.mutateAsync(resume.id))}
              />
            )}
            <Button
              title="Remove"
              variant="ghost"
              fullWidth={false}
              onPress={() => void askToRemove(resume)}
            />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs, paddingBottom: spacing.xs },
  name: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.lg },
});
