import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { applicationsApi } from '../api';
import { ApplicationFormInput, buildApplicationForm } from '../services/fileUpload';
import { MyApplicationsResponse } from '../types';
import { useSignedIn } from './useAuth';
import { jobsKeys } from './useJobs';

export const applicationsKeys = {
  all: ['applications'] as const,
  mine: ['applications', 'mine'] as const,
};

const APPLICATIONS_PAGE_SIZE = 100;

/**
 * The seeker's applications (most recent first). Filtered client-side by
 * status tabs; also powers the "already applied" state on job screens.
 */
export function useMyApplications() {
  return useQuery<MyApplicationsResponse, Error>({
    queryKey: applicationsKeys.mine,
    queryFn: () =>
      applicationsApi.listMine({ page: 1, limit: APPLICATIONS_PAGE_SIZE }),
    enabled: useSignedIn(),
    staleTime: 60_000,
  });
}

export function useAppliedJobIds(): Set<string> {
  const { data } = useMyApplications();
  return useMemo(() => new Set(data?.items.map((item) => item.job_id)), [data]);
}

export function useApplicationsSummary() {
  return useQuery({
    queryKey: [...applicationsKeys.all, 'summary'],
    queryFn: applicationsApi.summary,
  });
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: [...applicationsKeys.all, 'detail', id],
    queryFn: () => applicationsApi.getById(id),
  });
}

export function useApplyToJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ApplicationFormInput) => applicationsApi.apply(buildApplicationForm(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: jobsKeys.recommended });
      void queryClient.invalidateQueries({ queryKey: applicationsKeys.all });
    },
    // The employer may have changed the questions or closed the job.
    onError: (_, { jobId }) =>
      void queryClient.invalidateQueries({ queryKey: jobsKeys.detail(jobId) }),
  });
}

export function useConfirmInterview(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (seen: string) => applicationsApi.confirmInterview(id, seen),
    // Also after a refusal: then there is a new time to show.
    onSettled: () => queryClient.invalidateQueries({ queryKey: applicationsKeys.all }),
  });
}

export function useWithdrawApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: applicationsApi.withdraw,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: applicationsKeys.all });
    },
  });
}
