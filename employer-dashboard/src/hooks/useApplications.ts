"use client";

import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type {
  Application,
  ApplicationDetail,
  ApplicationStatus,
  Page,
  RecruitmentStatistics,
} from "@/types";

export const APPLICATIONS_QUERY_KEY = ["applications"];

export interface ApplicationFilters {
  status?: string;
  job_id?: string;
  search?: string;
  city?: string;
  min_experience?: string;
  upcoming_interviews?: boolean;
  sort_by?: "applied_at" | "matching_skills" | "interview_date";
  sort_order?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export function useApplications(filters: ApplicationFilters = {}) {
  return useQuery({
    queryKey: [...APPLICATIONS_QUERY_KEY, "list", filters],
    queryFn: async () =>
      (
        await api.get<Page<Application>>("/applications/company", {
          params: { limit: 20, sort_by: "applied_at", sort_order: "desc", ...filters },
        })
      ).data,
    placeholderData: (previous) => previous,
  });
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: [...APPLICATIONS_QUERY_KEY, "detail", id],
    queryFn: async () => (await api.get<ApplicationDetail>(`/applications/${id}`)).data,
  });
}

export function useRecruitmentStatistics() {
  return useQuery({
    queryKey: [...APPLICATIONS_QUERY_KEY, "statistics"],
    queryFn: async () =>
      (await api.get<RecruitmentStatistics>("/applications/company/statistics")).data,
  });
}

export function useUpdateApplicationStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { status: ApplicationStatus } & InterviewPlan) =>
      (await api.patch<Application>(`/applications/${id}/status`, data)).data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY }),
  });
}

interface InterviewPlan {
  interview_date?: string;
  interview_place?: string | null;
}

export function useSetInterview(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plan: InterviewPlan) => api.put(`/applications/${id}/interview`, plan),
    onSettled: () => queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY }),
  });
}

const SELECTED_QUERY_KEY = ["selected-applicants"];

/** The ids that are ticked in the list. Kept while someone reads an application and comes back. */
export function useSelectedApplicants() {
  const queryClient = useQueryClient();
  const { data: ids = [] } = useQuery<string[]>({
    queryKey: SELECTED_QUERY_KEY,
    queryFn: skipToken,
    gcTime: Infinity,
  });
  const setIds = (next: string[]) => queryClient.setQueryData(SELECTED_QUERY_KEY, next);
  return [ids, setIds] as const;
}

/** One step for several applicants. Those who changed in the meantime are skipped. */
export function useMoveApplications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { application_ids: string[]; status: ApplicationStatus }) =>
      (await api.patch<{ changed: string[]; skipped: string[] }>("/applications/status", data))
        .data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY }),
  });
}

export function useUpdateNotes(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (employer_notes: string | null) =>
      (await api.patch<ApplicationDetail>(`/applications/${id}/notes`, { employer_notes })).data,
    onSuccess: (saved) =>
      queryClient.setQueryData([...APPLICATIONS_QUERY_KEY, "detail", id], saved),
  });
}
