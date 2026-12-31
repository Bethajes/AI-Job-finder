"use client";

import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { JobFormOutput } from "@/lib/validations";
import type { Job, OwnJob, Page } from "@/types";

export const JOBS_QUERY_KEY = ["jobs"];

export interface JobFilters {
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}

/** The jobs of all the employer's companies, newest first. */
export function useOwnJobs(filters: JobFilters = {}) {
  return useQuery({
    queryKey: [...JOBS_QUERY_KEY, "mine", filters],
    queryFn: async () =>
      (await api.get<Page<OwnJob>>("/jobs/mine", { params: filters })).data,
    placeholderData: (previous) => previous,
  });
}

export function useJob(jobId: string | null) {
  return useQuery({
    queryKey: [...JOBS_QUERY_KEY, "detail", jobId],
    queryFn: jobId ? async () => (await api.get<Job>(`/jobs/${jobId}`)).data : skipToken,
  });
}

function useJobMutation<T, R>(request: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ["applications"] }),
      ]),
  });
}

export function useCreateJob() {
  return useJobMutation(async (data: JobFormOutput) => (await api.post<Job>("/jobs", data)).data);
}

export function useUpdateJob(jobId: string) {
  return useJobMutation(
    // A job stays with the company that posted it.
    async (data: JobFormOutput) =>
      (await api.put<Job>(`/jobs/${jobId}`, { ...data, company_id: undefined })).data
  );
}

/** Also reopens a closed or expired job. */
export function usePublishJob() {
  return useJobMutation(
    async (jobId: string) => (await api.patch<Job>(`/jobs/${jobId}/publish`)).data
  );
}

export function useCloseJob() {
  return useJobMutation(
    async (jobId: string) => (await api.patch<Job>(`/jobs/${jobId}/close`)).data
  );
}

/** Removes a draft. A job that was public is closed instead. */
export function useDeleteJob() {
  return useJobMutation(async (jobId: string) => {
    await api.delete(`/jobs/${jobId}`);
  });
}
