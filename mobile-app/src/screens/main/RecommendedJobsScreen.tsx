import React from 'react';
import { FlatList } from 'react-native';

import { ErrorCard, Loading, Screen } from '../../components/common';
import { NoRecommendations, SearchJobCard } from '../../components/jobs';
import { listStyles } from '../../constants/styles';
import { useRecommendedJobs } from '../../hooks/useJobs';
import { t } from '../../i18n';
import { extractErrorMessage } from '../../utils/errors';

export function RecommendedJobsScreen() {
  const query = useRecommendedJobs();
  return (
    <Screen title={t('Jobs that fit you')} scroll={false}>
      <FlatList
        data={query.data?.pages.flatMap((page) => page.items) ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={listStyles.content}
        refreshing={query.isRefetching && !query.isFetchingNextPage}
        onRefresh={() => void query.refetch()}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        renderItem={({ item }) => <SearchJobCard job={item} />}
        ListEmptyComponent={
          query.data ? (
            <NoRecommendations needsProfile={query.data.pages[0].needs_profile} />
          ) : query.isError ? (
            <ErrorCard
              message={extractErrorMessage(query.error)}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <Loading />
          )
        }
      />
    </Screen>
  );
}
