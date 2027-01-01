import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { labelOf } from '../../constants/labels';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { t } from '../../i18n';
import { formatDate, formatSalaryRange, placeOf } from '../../utils/format';
import { Avatar } from '../common/Layout';

interface JobCardProps {
  /** What a search result and a saved job have in common. */
  job: {
    title: string;
    companyName: string;
    companyLogo: string | null;
    isVerified?: boolean;
    employment_type: string;
    experience_level?: string;
    work_arrangement?: string;
    is_remote: boolean;
    location: string | null;
    salary_min: number | null;
    salary_max: number | null;
    currency: string;
    posted_date?: string | null;
  };
  /** Replaces the date, for example when the job is closed. */
  note?: string;
  /** Why the job is recommended. */
  reasons?: string;
  isSaved: boolean;
  onPress: () => void;
  onToggleSave: () => void;
}

export const JobCard = React.memo(function JobCard({
  job,
  note,
  reasons,
  isSaved,
  onPress,
  onToggleSave,
}: JobCardProps) {
  const details = [
    placeOf(job),
    labelOf(job.employment_type),
    job.experience_level && labelOf(job.experience_level),
  ].filter(Boolean);
  const footnote = note ?? (job.posted_date ? t('Posted {date}', { date: formatDate(job.posted_date) }) : null);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${job.title}, ${job.companyName}`}
        onPress={onPress}
        style={({ pressed }) => [styles.content, pressed && styles.pressed]}
      >
        <View style={styles.header}>
          <Avatar name={job.companyName} uri={job.companyLogo} square />
          <View style={styles.headerText}>
            <Text style={styles.title} numberOfLines={2}>
              {job.title}
            </Text>
            <View style={styles.companyRow}>
              <Text style={styles.company} numberOfLines={1}>
                {job.companyName}
              </Text>
              {job.isVerified ? (
                <Ionicons
                  name="checkmark-circle"
                  size={14}
                  color={colors.primary}
                  accessibilityLabel={t('Verified company')}
                />
              ) : null}
            </View>
          </View>
        </View>
        <Text style={styles.details}>{details.join(' · ')}</Text>
        {reasons ? (
          <View style={styles.reasons}>
            <Ionicons name="checkmark" size={16} color={colors.primary} />
            <Text style={styles.reasonsText}>{reasons}</Text>
          </View>
        ) : null}
        <View style={styles.footer}>
          <Text style={styles.salary}>
            {formatSalaryRange(job.salary_min, job.salary_max, job.currency)}
          </Text>
          {footnote ? <Text style={styles.date}>{footnote}</Text> : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${isSaved ? t('Remove from saved jobs') : t('Save')}: ${job.title}`}
        onPress={onToggleSave}
        hitSlop={8}
        style={styles.save}
      >
        <Ionicons
          name={isSaved ? 'bookmark' : 'bookmark-outline'}
          size={22}
          color={isSaved ? colors.primary : colors.textMuted}
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  content: { gap: spacing.sm + 2, padding: spacing.md },
  pressed: { opacity: 0.7 },
  header: { flexDirection: 'row', gap: spacing.sm + 4, paddingRight: spacing.xl },
  headerText: { flex: 1 },
  title: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  companyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  company: { flexShrink: 1, fontSize: fontSize.sm, color: colors.textMuted },
  details: { fontSize: fontSize.sm, color: colors.textMuted },
  reasons: { flexDirection: 'row', gap: spacing.xs },
  reasonsText: { flex: 1, fontSize: fontSize.sm, color: colors.primaryDark },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  salary: { fontSize: fontSize.sm + 1, fontFamily: fontFamily.bold, color: colors.primaryDark },
  date: { fontSize: fontSize.sm - 1, color: colors.textMuted },
  save: { position: 'absolute', top: spacing.sm, right: spacing.sm, padding: spacing.sm },
});
