import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  ErrorCard,
  Loading,
  Screen,
  StateCard,
  showError,
} from '../../components/common';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useNotificationPreferences } from '../../hooks/useNotifications';
import { useRemoveSearch, useSavedSearches } from '../../hooks/useSavedSearches';
import { t } from '../../i18n';
import { openJobs } from '../../navigation/openJobs';
import { extractErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';
import { describeSearch } from '../../utils/searches';

export function SavedSearchesScreen() {
  const navigation = useNavigation();
  const { data, isLoading, error, refetch, isRefetching } = useSavedSearches();
  const preferences = useNotificationPreferences();
  const remove = useRemoveSearch();

  return (
    <Screen
      title={t('Saved searches')}
      onRefresh={() => void refetch()}
      isRefreshing={isRefetching}
    >
      {isLoading ? <Loading /> : null}
      {error && !data ? (
        <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />
      ) : null}
      {data?.length === 0 ? (
        <StateCard
          icon="notifications-outline"
          title={t('No saved searches')}
          message={t('Search for jobs, then tap “Save this search” to hear about new ones.')}
          action={t('Find jobs')}
          onAction={() => openJobs(navigation)}
        />
      ) : null}
      {data?.length && preferences.data ? (
        preferences.data.new_jobs ? (
          <Text style={styles.muted}>{t('You hear about each new job that matches one of these.')}</Text>
        ) : (
          <Card style={styles.card}>
            <Text style={styles.name}>{t('News about new jobs is turned off')}</Text>
            <Button
              title={t('Settings')}
              variant="outline"
              onPress={() => navigation.navigate('Settings')}
            />
          </Card>
        )
      ) : null}
      {data?.map(({ id, filters, created_at }) => {
        const name = describeSearch(filters);
        return (
          <Card key={id} style={styles.card}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.muted}>{t('added {date}', { date: formatDate(created_at) })}</Text>
            <View style={styles.actions}>
              <Button
                title={t('Show jobs')}
                variant="ghost"
                fullWidth={false}
                onPress={() => openJobs(navigation, id)}
              />
              <Button
                title={t('Remove')}
                variant="ghost"
                fullWidth={false}
                disabled={remove.isPending}
                onPress={() =>
                  remove.mutate(id, {
                    onError: (failure) => showError(extractErrorMessage(failure)),
                  })
                }
              />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs, paddingBottom: spacing.xs },
  name: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.lg },
});
