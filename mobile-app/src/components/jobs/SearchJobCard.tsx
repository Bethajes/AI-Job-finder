import { useNavigation } from '@react-navigation/native';
import React from 'react';

import { useSavedJobIds, useToggleSavedJob } from '../../hooks/useSavedJobs';
import { useMembersOnly } from '../../navigation/useMembersOnly';
import { JobMatch, JobSearchItem } from '../../types';
import { JobCard } from './JobCard';
import { reasonsOf } from './reasons';

/** A search result that opens the job, and can be saved. A recommended one says why it fits. */
export function SearchJobCard({ job }: { job: JobSearchItem & { match?: JobMatch } }) {
  const navigation = useNavigation();
  const { mutate: toggleSaved } = useToggleSavedJob();
  const membersOnly = useMembersOnly();
  const isSaved = useSavedJobIds().has(job.id);
  return (
    <JobCard
      job={{
        ...job,
        companyName: job.company.name,
        companyLogo: job.company.logo_url,
        isVerified: job.company.is_verified,
      }}
      reasons={job.match && reasonsOf(job.match)}
      isSaved={isSaved}
      onPress={() => navigation.navigate('JobDetail', { jobId: job.id }, { pop: false })}
      onToggleSave={() =>
        membersOnly('save', () => toggleSaved({ jobId: job.id, save: !isSaved, job }))
      }
    />
  );
}
