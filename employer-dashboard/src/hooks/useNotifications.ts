"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { AppNotification, Page } from "@/types";

export const NOTIFICATIONS_QUERY_KEY = ["notifications"];

export function useNotifications(page = 1, limit = 20) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_QUERY_KEY, page, limit],
    queryFn: async () =>
      (
        await api.get<Page<AppNotification> & { unread: number }>("/notifications", {
          params: { page, limit },
        })
      ).data,
    refetchInterval: 60_000,
    placeholderData: (previous) => previous,
  });
}

/** Marks one notification or, without an id, all of them. */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id?: string) =>
      api.post(id ? `/notifications/${id}/read` : "/notifications/read-all"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
  });
}

const ABOUT_AN_APPLICANT = ["new_application", "interview_reminder", "interview_confirmed"];

/** The page of this dashboard that a notification is about. */
export function notificationHref({ type, data }: AppNotification): string {
  if (ABOUT_AN_APPLICANT.includes(type) && data.application_id) return `/applicants/${data.application_id}`;
  if (type === "new_message" && data.application_id) return `/applicants/${data.application_id}#messages`;
  if (type === "applicants_waiting") return "/applicants?status=applied";
  if (type === "company_verification" || type === "company_invitation") return "/profile";
  if (data.job_id) return `/jobs/${data.job_id}/edit`;
  return "/notifications";
}
