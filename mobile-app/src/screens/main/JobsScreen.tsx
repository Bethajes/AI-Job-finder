import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  JobCardSkeleton,
  JobFiltersModal,
  JobSearchBar,
  SearchJobCard,
} from '../../components/jobs';
import { ErrorCard, StateCard } from '../../components/common';
import { listStyles } from '../../constants/styles';
import {
  colors,
  fontFamily,
  fontSize,
  radius,
  spacing,
} from '../../constants/theme';
import { useInfiniteJobs } from '../../hooks/useJobs';
import { t } from '../../i18n';
import { JobFilters } from '../../types';
import { extractErrorMessage } from '../../utils/errors';

export function JobsScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<JobFilters>({});
  const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);

  const effectiveFilters = useMemo<JobFilters>(
    () => ({ ...filters, q: searchQuery || undefined }),
    [filters, searchQuery],
  );

  const jobsQuery = useInfiniteJobs(effectiveFilters);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, refetch, isError, error, isLoading, isRefetching } =
    jobsQuery;

  const jobs = useMemo(
    () => jobsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [jobsQuery.data],
  );

  const isSimilar = jobsQuery.data?.pages[0]?.is_similar ?? false;
  const activeFilterCount = Object.keys(filters).length;

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('Find jobs')}</Text>
        <View style={styles.controlsRow}>
          <JobSearchBar onSearch={setSearchQuery} />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('Open filters')}
            style={styles.filterButton}
            onPress={() => setIsFilterModalVisible(true)}
          >
            <Ionicons name="options-outline" size={20} color={colors.primaryDark} />
            {activeFilterCount > 0 ? (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>
        {activeFilterCount > 0 ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => setFilters({})}
            style={styles.clearFilters}
          >
            <Ionicons name="close-circle" size={14} color={colors.textMuted} />
            <Text style={styles.clearFiltersText}>
              {activeFilterCount === 1
                ? t('Clear the filter')
                : t('Clear {count} filters', { count: activeFilterCount })}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {isLoading ? (
        <View style={listStyles.content}>
          {[1, 2, 3, 4].map((index) => (
            <JobCardSkeleton key={index} />
          ))}
        </View>
      ) : isError ? (
        <View style={listStyles.content}>
          <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />
        </View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <SearchJobCard job={item} />}
          contentContainerStyle={listStyles.content}
          onEndReachedThreshold={0.5}
          onEndReached={loadMore}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching && !isFetchingNextPage}
              onRefresh={() => void refetch()}
              tintColor={colors.primary}
            />
          }
          ListHeaderComponent={
            isSimilar ? (
              <Text style={styles.similar}>{t('Nothing matches “{searchQuery}” exactly. These jobs are similar.', { searchQuery })}</Text>
            ) : null
          }
          ListEmptyComponent={
            <StateCard
              icon="briefcase-outline"
              title={t('No jobs found')}
              message={
                searchQuery || activeFilterCount
                  ? t('Try other words, or fewer filters.')
                  : t('New jobs will show here as soon as employers publish them.')
              }
              action={activeFilterCount ? t('Clear the filters') : undefined}
              onAction={() => setFilters({})}
            />
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View style={styles.footerLoading}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : null
          }
        />
      )}

      <JobFiltersModal
        visible={isFilterModalVisible}
        filters={filters}
        onClose={() => setIsFilterModalVisible(false)}
        onApply={setFilters}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm + 2,
    gap: spacing.md - 2,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: fontSize.xl,
    fontFamily: fontFamily.bold,
    color: colors.text,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  filterBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontSize: fontSize.sm - 3,
    fontFamily: fontFamily.bold,
    color: colors.white,
  },
  clearFilters: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
  },
  clearFiltersText: {
    fontSize: fontSize.sm - 1,
    color: colors.textMuted,
  },
  similar: {
    marginBottom: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  footerLoading: {
    paddingTop: spacing.md,
  },
});
