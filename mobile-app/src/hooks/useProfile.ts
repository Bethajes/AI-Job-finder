import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { profileApi } from '../api';
import { translate } from '../i18n';
import { SeekerProfile } from '../types';
import { jobsKeys } from './useJobs';

export const profileKeys = {
  all: ['profile'] as const,
  mine: ['profile', 'mine'] as const,
  completeness: ['profile', 'completeness'] as const,
  resumes: ['profile', 'resumes'] as const,
};

export function useProfile() {
  return useQuery<SeekerProfile>({ queryKey: profileKeys.mine, queryFn: profileApi.get });
}

export function useCompleteness() {
  return useQuery({ queryKey: profileKeys.completeness, queryFn: profileApi.completeness });
}

export function useResumes() {
  return useQuery({ queryKey: profileKeys.resumes, queryFn: profileApi.resumes });
}

/** Any change to the profile also changes how complete it is, and which jobs fit. */
function useProfileMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: jobsKeys.recommended });
      return queryClient.invalidateQueries({ queryKey: profileKeys.all });
    },
  });
}

export const useUpdateProfile = () => useProfileMutation(profileApi.update);
export const useUploadPhoto = () => useProfileMutation(profileApi.uploadPhoto);
export const useRemovePhoto = () => useProfileMutation(() => profileApi.removePhoto());
export const useUploadResume = () => useProfileMutation(profileApi.uploadResume);
export const useMakeResume = () => useProfileMutation(() => profileApi.makeResume());
export const useSetDefaultResume = () => useProfileMutation(profileApi.setDefaultResume);
export const useRemoveResume = () => useProfileMutation(profileApi.removeResume);

/** Suggestions for pickers. They rarely change. */
export function useReference() {
  const { data } = useQuery({
    queryKey: ['reference'],
    queryFn: profileApi.reference,
    staleTime: 24 * 60 * 60 * 1000,
  });
  const asOptions = (values: string[] = []) =>
    values.map((value) => ({ value, label: translate(value) }));
  return {
    cities: asOptions([...new Set(data?.regions.flatMap((region) => region.cities))].sort()),
    places: asOptions([
      ...new Set([
        ...(data?.regions.map((region) => region.name) ?? []),
        ...(data?.regions.flatMap((region) => region.cities) ?? []),
      ]),
    ]),
    industries: asOptions(data?.industries),
    languages: asOptions(data?.languages),
  };
}
