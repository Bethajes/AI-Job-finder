import { useNavigation } from '@react-navigation/native';
import React from 'react';

import { useSavedJobIds, useToggleSavedJob } from '../../hooks/useSavedJobs';
import { JobSearchItem } from '../../types';
import { JobCard } from './JobCard';

/** A search result that opens the job, and can be saved. */
export function SearchJobCard({ job }: { job: JobSearchItem }) {
  const navigation = useNavigation();
  const { mutate: toggleSaved } = useToggleSavedJob();
  const isSaved = useSavedJobIds().has(job.id);
  return (
    <JobCard
      job={{
        ...job,
        companyName: job.company.name,
        companyLogo: job.company.logo_url,
        isVerified: job.company.is_verified,
      }}
      isSaved={isSaved}
      onPress={() => navigation.navigate('JobDetail', { jobId: job.id }, { pop: false })}
      onToggleSave={() => toggleSaved({ jobId: job.id, save: !isSaved, job })}
    />
  );
}
