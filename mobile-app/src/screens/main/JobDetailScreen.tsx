import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { jobsApi } from '../../api';
import {
  Avatar,
  Button,
  Card,
  Chip,
  Chips,
  ErrorCard,
  Loading,
  Screen,
  SectionTitle,
} from '../../components/common';
import { ApplyModal, SearchJobCard } from '../../components/jobs';
import { ReportSheet } from '../../components/ReportSheet';
import { EMPLOYER_APP_URL } from '../../config';
import { REPORT_REASONS, labelOf } from '../../constants/labels';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useAppliedJobIds } from '../../hooks/useApplications';
import { useJob } from '../../hooks/useJobs';
import { useSavedJobIds, useToggleSavedJob } from '../../hooks/useSavedJobs';
import { t, translate } from '../../i18n';
import { RootStackParamList } from '../../navigation/types';
import { JobDetailResponse } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { formatDate, formatSalaryRange, placeOf } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'JobDetail'>;

export function JobDetailScreen({ route }: Props) {
  const { jobId } = route.params;
  const { data: job, isLoading, error, refetch, isRefetching } = useJob(jobId);
  const hasApplied = useAppliedJobIds().has(jobId);
  const isSaved = useSavedJobIds().has(jobId);
  const toggleSaved = useToggleSavedJob();
  const [sheet, setSheet] = useState<'apply' | 'report' | null>(null);
  const close = () => setSheet(null);

  if (!job) {
    return (
      <Screen title={t('Job')}>
        {isLoading ? (
          <Loading message={t('Loading the job')} />
        ) : (
          <ErrorCard
            message={extractErrorMessage(error, t('This job is not available.'))}
            onRetry={() => void refetch()}
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      title={t('Job')}
      onRefresh={() => void refetch()}
      isRefreshing={isRefetching}
      action={
        <View style={styles.actions}>
          <IconButton icon="share-social-outline" label={t('Share')} onPress={() => void share(job)} />
          <IconButton
            icon={isSaved ? 'bookmark' : 'bookmark-outline'}
            label={isSaved ? t('Remove from saved jobs') : t('Save job')}
            onPress={() => toggleSaved.mutate({ jobId, save: !isSaved, job })}
          />
        </View>
      }
      footer={
        <Button
          title={
            hasApplied ? t('You applied') : job.is_open ? t('Apply') : t('No longer accepting applications')
          }
          disabled={hasApplied || !job.is_open}
          onPress={() => setSheet('apply')}
        />
      }
    >
      <Card style={styles.card}>
        <View style={styles.header}>
          <Avatar name={job.company.name} uri={job.company.logo_url} size={56} square />
          <View style={styles.flex}>
            <Text accessibilityRole="header" style={styles.title}>
              {job.title}
            </Text>
            <Text style={styles.muted}>{job.company.name}</Text>
            {job.company.is_verified ? (
              <View style={styles.verified}>
                <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                <Text style={styles.verifiedText}>{t('Verified company')}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <Text style={styles.salary}>
          {formatSalaryRange(job.salary_min, job.salary_max, job.currency)}
        </Text>
        <Fact label={t('Place')} value={[placeOf(job), job.region && translate(job.region)].filter(Boolean).join(', ')} />
        <Fact label={t('Work')} value={labelOf(job.work_arrangement)} />
        <Fact label={t('Employment')} value={labelOf(job.employment_type)} />
        <Fact label={t('Experience')} value={labelOf(job.experience_level)} />
        <Fact label={t('Education')} value={job.education_level && labelOf(job.education_level)} />
        <Fact label={t('Industry')} value={job.industry && translate(job.industry)} />
        <Fact label={t('Open positions')} value={job.vacancies > 1 ? String(job.vacancies) : null} />
        <Fact label={t('Published')} value={formatDate(job.posted_date)} />
        <Fact label={t('Apply before')} value={formatDate(job.application_deadline)} />
      </Card>

      <SectionTitle>{t('About the job')}</SectionTitle>
      <Text style={styles.body}>{job.description}</Text>
      <BulletList title={t('Responsibilities')} items={job.responsibilities} />
      <BulletList title={t('Requirements')} items={job.requirements} />
      {job.tags?.length ? (
        <Chips>
          {job.tags.map((tag) => (
            <Chip key={tag} label={tag} />
          ))}
        </Chips>
      ) : null}

      <Card style={styles.card}>
        <Text style={styles.safety}>
          {t('Be careful with anyone who asks you to pay for a job, an interview or training.')}
        </Text>
        <Button title={t('Report this job')} variant="ghost" onPress={() => setSheet('report')} />
      </Card>

      {job.related_jobs.length ? <SectionTitle>{t('Similar jobs')}</SectionTitle> : null}
      {job.related_jobs.slice(0, 5).map((related) => (
        <SearchJobCard key={related.id} job={related} />
      ))}

      {sheet === 'apply' ? <ApplyModal job={job} onClose={close} /> : null}
      {sheet === 'report' ? (
        <ReportSheet
          title={t('Report this job')}
          note={t('The employer does not see who sent a report.')}
          thanks={t('Thank you. Our team will look at this job.')}
          reasons={REPORT_REASONS}
          onSend={(reason, details) => jobsApi.report(jobId, reason, details)}
          onClose={close}
        />
      ) : null}
    </Screen>
  );
}

async function share(job: JobDetailResponse) {
  const message = [
    `${job.title}, ${job.company.name}`,
    placeOf(job),
    formatSalaryRange(job.salary_min, job.salary_max, job.currency),
    t('Found on JobFinder'),
    `${EMPLOYER_APP_URL}/job/${job.id}`,
  ].join('\n');
  // Rejects when the person closes the share sheet on the web.
  await Share.share({ message }).catch(() => undefined);
}

function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={onPress}>
      <Ionicons name={icon} size={24} color={colors.primary} />
    </Pressable>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  return value ? (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  ) : null;
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  return items.length ? (
    <>
      <SectionTitle>{title}</SectionTitle>
      <View style={styles.list}>
        {items.map((item) => (
          <View key={item} style={styles.bullet}>
            <Text style={styles.body}>•</Text>
            <Text style={[styles.body, styles.flex]}>{item}</Text>
          </View>
        ))}
      </View>
    </>
  ) : null;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.lg },
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', gap: spacing.md },
  title: { fontSize: fontSize.lg + 1, fontFamily: fontFamily.bold, color: colors.text },
  muted: { marginTop: 2, fontSize: fontSize.sm + 1, color: colors.textMuted },
  verified: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  verifiedText: { fontSize: fontSize.sm, color: colors.primaryDark },
  salary: {
    marginVertical: spacing.xs,
    fontSize: fontSize.lg,
    fontFamily: fontFamily.bold,
    color: colors.primaryDark,
  },
  fact: { flexDirection: 'row', gap: spacing.md },
  factLabel: { width: 110, fontSize: fontSize.sm + 1, color: colors.textMuted },
  factValue: { flex: 1, fontSize: fontSize.sm + 1, color: colors.text },
  body: { fontSize: fontSize.md, lineHeight: 23, color: colors.text },
  list: { gap: spacing.xs },
  bullet: { flexDirection: 'row', gap: spacing.sm },
  safety: { fontSize: fontSize.sm + 1, lineHeight: 20, color: colors.textMuted },
});
