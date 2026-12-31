import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorCard, Loading, Screen, StateCard } from '../../components/common';
import { listStyles } from '../../constants/styles';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { useMarkRead, useNotifications } from '../../hooks/useNotifications';
import { t } from '../../i18n';
import { AppNotification } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

export function NotificationsScreen() {
  const navigation = useNavigation();
  const query = useNotifications();
  const { mutate: markRead } = useMarkRead();
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  const open = ({ id, read_at, data }: AppNotification) => {
    if (!read_at) markRead(id);
    if (data.application_id) {
      navigation.navigate('ApplicationDetail', { applicationId: data.application_id });
    } else if (data.job_id) {
      navigation.navigate('JobDetail', { jobId: data.job_id });
    }
  };

  return (
    <Screen
      title={t('Notifications')}
      scroll={false}
      action={
        items.some((item) => !item.read_at) ? (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => markRead(undefined)}>
            <Text style={styles.link}>{t('Mark all as read')}</Text>
          </Pressable>
        ) : undefined
      }
    >
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={listStyles.content}
        refreshing={query.isRefetching && !query.isFetchingNextPage}
        onRefresh={() => void query.refetch()}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.read_at ? '' : `${t('Unread')}. `}${item.title}. ${item.body}`}
            onPress={() => open(item)}
            style={[styles.item, !item.read_at && styles.unread]}
          >
            <View style={styles.row}>
              <Text style={styles.title}>{item.title}</Text>
              {item.read_at ? null : <View style={styles.dot} />}
            </View>
            <Text style={styles.body}>{item.body}</Text>
            <Text style={styles.date}>{formatDateTime(item.created_at)}</Text>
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
              icon="notifications-outline"
              title={t('No notifications')}
              message={t('News about your applications, and new jobs that fit your profile, will show here.')}
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { fontSize: fontSize.sm + 1, fontFamily: fontFamily.medium, color: colors.primary },
  item: {
    gap: spacing.xs,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  unread: { borderColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  body: { fontSize: fontSize.sm + 1, lineHeight: 20, color: colors.text },
  date: { fontSize: fontSize.sm - 1, color: colors.textMuted },
});
