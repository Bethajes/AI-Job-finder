"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  sort_by?: "applied_at" | "matching_skills";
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
    mutationFn: async (data: { status: ApplicationStatus; interview_date?: string }) =>
      (await api.patch<Application>(`/applications/${id}/status`, data)).data,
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
