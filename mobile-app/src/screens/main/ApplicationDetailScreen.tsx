import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  ErrorCard,
  Loading,
  Screen,
  SectionTitle,
  confirm,
  showError,
  showMessage,
} from '../../components/common';
import { ApplicationStatusBadge, InterviewCard } from '../../components/jobs';
import { statusLabel } from '../../constants/labels';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { useApplication, useWithdrawApplication } from '../../hooks/useApplications';
import { t } from '../../i18n';
import { RootStackParamList } from '../../navigation/types';
import { ApplicationStatus } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

/** After these, nothing changes any more. */
const FINISHED: ApplicationStatus[] = ['hired', 'rejected', 'withdrawn'];

type Props = NativeStackScreenProps<RootStackParamList, 'ApplicationDetail'>;

export function ApplicationDetailScreen({ route, navigation }: Props) {
  const { data, isLoading, error, refetch, isRefetching } = useApplication(
    route.params.applicationId,
  );
  const withdraw = useWithdrawApplication();

  if (!data) {
    return (
      <Screen title={t('Application')}>
        {isLoading ? (
          <Loading />
        ) : (
          <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />
        )}
      </Screen>
    );
  }

  const askToWithdraw = async () => {
    const confirmed = await confirm({
      title: t('Withdraw this application?'),
      message: t('{company_name} will see that you are no longer interested. You cannot undo this.', { company_name: data.job.company_name }),
      confirmLabel: t('Withdraw'),
      destructive: true,
    });
    if (!confirmed) return;
    withdraw.mutate(data.id, {
      onSuccess: () => showMessage(t('Your application was withdrawn.')),
      onError: (failure) => showError(extractErrorMessage(failure)),
    });
  };

  return (
    <Screen title={t('Application')} onRefresh={() => void refetch()} isRefreshing={isRefetching}>
      <Card style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          {data.job.title}
        </Text>
        <Text style={styles.muted}>{data.job.company_name}</Text>
        <ApplicationStatusBadge status={data.status} />
        <Button
          title={t('See the job')}
          variant="outline"
          fullWidth={false}
          onPress={() => navigation.navigate('JobDetail', { jobId: data.job_id })}
        />
        <Button
          title={
            data.unread_messages
              ? t('Messages ({count} new)', { count: data.unread_messages })
              : t('Messages')
          }
          onPress={() => navigation.navigate('Messages', { applicationId: data.id })}
        />
      </Card>

      {data.status === 'interviewed' ? (
        <InterviewCard
          application={data}
          onAskForAnotherTime={() =>
            navigation.navigate('Messages', {
              applicationId: data.id,
              draft: t('Could we do the interview at another time?'),
            })
          }
        />
      ) : null}

      <SectionTitle>{t('History')}</SectionTitle>
      <Card style={styles.card}>
        {data.status_changes.map(({ status, changed_at }) => (
          <View key={`${status}${changed_at}`} style={styles.step}>
            <View style={styles.dot} />
            <Text style={styles.stepText}>{statusLabel(status)}</Text>
            <Text style={styles.muted}>{formatDateTime(changed_at)}</Text>
          </View>
        ))}
      </Card>

      <SectionTitle>{t('What you sent')}</SectionTitle>
      <Card style={styles.card}>
        <Text style={styles.body}>{t('CV: {name}', { name: data.resume_file_name ?? t('not available') })}</Text>
        {data.cover_letter ? <Text style={styles.body}>{data.cover_letter}</Text> : null}
        {data.answers.map(({ question, answer }) => (
          <View key={question}>
            <Text style={styles.muted}>{question}</Text>
            <Text style={styles.body}>{answer}</Text>
          </View>
        ))}
      </Card>

      {FINISHED.includes(data.status) ? null : (
        <Button
          title={t('Withdraw application')}
          variant="danger"
          loading={withdraw.isPending}
          onPress={() => void askToWithdraw()}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { fontSize: fontSize.lg, fontFamily: fontFamily.bold, color: colors.text },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 28 },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  stepText: { flex: 1, fontSize: fontSize.md, color: colors.text },
  body: { fontSize: fontSize.md, lineHeight: 22, color: colors.text },
});
