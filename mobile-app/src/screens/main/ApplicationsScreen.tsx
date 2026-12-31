import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  Avatar,
  Chip,
  ErrorCard,
  Loading,
  Screen,
  StateCard,
} from '../../components/common';
import { ApplicationStatusBadge } from '../../components/jobs';
import { NotificationsButton } from '../../components/NotificationsButton';
import { APPLICATION_STATUSES } from '../../constants/labels';
import { listStyles } from '../../constants/styles';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { useMyApplications } from '../../hooks/useApplications';
import { t } from '../../i18n';
import { extractErrorMessage } from '../../utils/errors';
import { formatDate, formatInterview } from '../../utils/format';

export function ApplicationsScreen() {
  const navigation = useNavigation();
  const query = useMyApplications();
  const [status, setStatus] = useState<string | null>(null);

  const all = query.data?.items ?? [];
  const shown = status ? all.filter((item) => item.status === status) : all;
  // Only the ones that would show something.
  const filters = APPLICATION_STATUSES.map((option) => ({
    ...option,
    count: all.filter((item) => item.status === option.value).length,
  })).filter((option) => option.count > 0);

  return (
    <Screen title={t('My applications')} back={false} scroll={false} action={<NotificationsButton />}>
      {filters.length > 1 ? (
        <View style={styles.filters}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            <Chip
              label={t('All ({count})', { count: all.length })}
              selected={!status}
              onPress={() => setStatus(null)}
            />
            {filters.map(({ value, label, count }) => (
              <Chip
                key={value}
                label={`${label} (${count})`}
                selected={status === value}
                onPress={() => setStatus(status === value ? null : value)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
      <FlatList
        data={shown}
        keyExtractor={(item) => item.id}
        contentContainerStyle={listStyles.content}
        refreshing={query.isRefetching}
        onRefresh={() => void query.refetch()}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[
              item.job.title,
              item.job.company_name,
              item.unread_messages && t('New messages: {count}', { count: item.unread_messages }),
            ]
              .filter(Boolean)
              .join(', ')}
            onPress={() => navigation.navigate('ApplicationDetail', { applicationId: item.id })}
            style={styles.item}
          >
            <Avatar name={item.job.company_name} uri={item.job.company_logo_url} square />
            <View style={styles.text}>
              <Text style={styles.title} numberOfLines={2}>
                {item.job.title}
              </Text>
              <Text style={styles.muted}>{item.job.company_name}</Text>
              <ApplicationStatusBadge status={item.status} />
              {item.unread_messages ? (
                <Text style={styles.unread}>
                  {t('New messages: {count}', { count: item.unread_messages })}
                </Text>
              ) : null}
              <Text style={styles.muted}>
                {item.status === 'interviewed' && item.interview_date
                  ? t('Interview on {interview_date}', { interview_date: formatInterview(item.interview_date) })
                  : t('Sent on {applied_at}', { applied_at: formatDate(item.applied_at) })}
              </Text>
              {item.status === 'interviewed' &&
              item.interview_date &&
              !item.interview_confirmed_at &&
              new Date(item.interview_date) > new Date() ? (
                <Text style={styles.unread}>{t('Say whether you will come')}</Text>
              ) : null}
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          query.isLoading ? (
            <Loading />
          ) : query.isError ? (
            <ErrorCard
              message={extractErrorMessage(query.error)}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <StateCard
              icon="document-text-outline"
              title={t('No applications yet')}
              message={t('Jobs you apply for show here, with every step the employer takes.')}
              action={t('Find jobs')}
              onAction={() => navigation.navigate('MainTabs', { screen: 'Jobs' })}
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterRow: { gap: spacing.sm, padding: spacing.sm + 2, paddingHorizontal: spacing.md },
  item: {
    flexDirection: 'row',
    gap: spacing.sm + 4,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  text: { flex: 1, gap: spacing.xs },
  title: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  unread: { fontSize: fontSize.sm, fontFamily: fontFamily.bold, color: colors.primary },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
});
