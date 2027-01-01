import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { FlatList } from 'react-native';

import { ErrorCard, Loading, Screen, StateCard } from '../../components/common';
import { JobCard } from '../../components/jobs';
import { listStyles } from '../../constants/styles';
import { useInfiniteSavedJobs, useToggleSavedJob } from '../../hooks/useSavedJobs';
import { t } from '../../i18n';
import { openJobs } from '../../navigation/openJobs';
import { extractErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';

export function SavedJobsScreen() {
  const navigation = useNavigation();
  const query = useInfiniteSavedJobs();
  const toggleSaved = useToggleSavedJob();

  return (
    <Screen title={t('Saved jobs')} scroll={false}>
      <FlatList
        data={query.data?.pages.flatMap((page) => page.items) ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={listStyles.content}
        refreshing={query.isRefetching && !query.isFetchingNextPage}
        onRefresh={() => void query.refetch()}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        renderItem={({ item: { job, job_id } }) => (
          <JobCard
            job={{ ...job, companyName: job.company_name, companyLogo: job.company_logo_url }}
            note={
              !job.is_open
                ? t('Closed')
                : job.application_deadline
                  ? t('Apply before {application_deadline}', { application_deadline: formatDate(job.application_deadline) })
                  : undefined
            }
            isSaved
            onPress={() => navigation.navigate('JobDetail', { jobId: job_id })}
            onToggleSave={() => toggleSaved.mutate({ jobId: job_id, save: false })}
          />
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
              icon="bookmark-outline"
              title={t('No saved jobs')}
              message={t('Tap the bookmark on a job to keep it here.')}
              action={t('Find jobs')}
              onAction={() => openJobs(navigation)}
            />
          )
        }
      />
    </Screen>
  );
}
