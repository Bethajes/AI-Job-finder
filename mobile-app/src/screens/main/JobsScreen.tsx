import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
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
import { ErrorCard, Loading, StateCard, showError, showMessage } from '../../components/common';
import { listStyles } from '../../constants/styles';
import {
  colors,
  fontFamily,
  fontSize,
  radius,
  spacing,
} from '../../constants/theme';
import { useSignedIn } from '../../hooks/useAuth';
import { useInfiniteJobs } from '../../hooks/useJobs';
import { useSaveSearch, useSavedSearches } from '../../hooks/useSavedSearches';
import { t } from '../../i18n';
import { MainTabParamList } from '../../navigation/types';
import { useMembersOnly } from '../../navigation/useMembersOnly';
import { JobFilters } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { isSameSearch, toSavedSearch } from '../../utils/searches';

/** Starts empty, or with a saved search. */
export function JobsScreen() {
  const { params } = useRoute<RouteProp<MainTabParamList, 'Jobs'>>();
  const { data, isLoading } = useSavedSearches();
  if (params?.search && isLoading) return <Loading />;
  const start = data?.find(({ id }) => id === params?.search)?.filters;
  return <JobSearch key={params?.opened} start={start} />;
}

function JobSearch({ start: { q = '', ...startFilters } = {} }: { start?: JobFilters }) {
  const [searchQuery, setSearchQuery] = useState(q);
  const [filters, setFilters] = useState<JobFilters>(startFilters);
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
          <JobSearchBar onSearch={setSearchQuery} initialText={q} />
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
        <View style={styles.actionsRow}>
          <SaveSearchButton filters={effectiveFilters} />
          {activeFilterCount > 0 ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => setFilters({})}
              style={styles.headerAction}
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
                  ? t('Try other words or fewer filters, or save this search to hear about new jobs.')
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

/** Nothing while the search is empty, and a link to the list when it is saved. */
function SaveSearchButton({ filters }: { filters: JobFilters }) {
  const navigation = useNavigation();
  const { data: searches } = useSavedSearches();
  const save = useSaveSearch();
  const wanted = toSavedSearch(filters);
  const membersOnly = useMembersOnly();
  const isVisitor = !useSignedIn();
  if (!wanted || (!searches && !isVisitor)) return null;

  const isSaved = Boolean(searches?.some((search) => isSameSearch(search.filters, wanted)));
  const label = isSaved ? t('Search saved') : t('Save this search');
  const press = () => {
    if (isSaved) {
      navigation.navigate('SavedSearches');
      return;
    }
    save.mutate(wanted, {
      onSuccess: () => showMessage(t('Saved. You will hear about new jobs that match.')),
      onError: (failure) => showError(extractErrorMessage(failure)),
    });
  };
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={save.isPending}
      onPress={() => membersOnly('search', press)}
      style={styles.headerAction}
    >
      <Ionicons
        name={isSaved ? 'notifications' : 'notifications-outline'}
        size={16}
        color={colors.primaryDark}
      />
      <Text style={styles.saveText}>{label}</Text>
    </TouchableOpacity>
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
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    gap: 4,
  },
  saveText: {
    fontSize: fontSize.sm,
    fontFamily: fontFamily.medium,
    color: colors.primaryDark,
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
