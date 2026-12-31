"use client";

import {
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { APPLICATIONS_QUERY_KEY } from "@/hooks/useApplications";
import { NOTIFICATIONS_QUERY_KEY } from "@/hooks/useNotifications";
import api from "@/lib/api";
import type { ChatMessage, Page } from "@/types";

const messagesKey = (applicationId: string) => ["messages", applicationId];
const path = (applicationId: string) => `/applications/${applicationId}/messages`;

/** Newest first. Looks for new messages while the page is open. */
export function useMessages(applicationId: string) {
  return useInfiniteQuery({
    queryKey: messagesKey(applicationId),
    queryFn: async ({ pageParam }) =>
      (
        await api.get<Page<ChatMessage> & { can_write: boolean; is_blocked: boolean }>(path(applicationId), {
          params: { page: pageParam },
        })
      ).data,
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_next ? last.page + 1 : undefined),
    refetchInterval: 10_000,
    staleTime: 0,
  });
}

export function useSendMessage(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post(path(applicationId), { body }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: messagesKey(applicationId) }),
  });
}

/** Ends the messages between this person and the company, or allows them again. */
export function useBlockMessages(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (blocked: boolean) =>
      api.request({ method: blocked ? "put" : "delete", url: `${path(applicationId)}/block` }),
    // For every application of this person.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["messages"] }),
  });
}

/** Tells the applicant that their messages were seen, and clears the counters. */
export function useMarkMessagesRead(applicationId: string, hasUnread: boolean) {
  const queryClient = useQueryClient();
  const mutationKey = ["read", applicationId];
  const isBusy = useIsMutating({ mutationKey }) > 0;
  const { mutate, isError } = useMutation({
    mutationKey,
    mutationFn: () => api.post(`${path(applicationId)}/read`),
    onSuccess: () =>
      Promise.all(
        [messagesKey(applicationId), APPLICATIONS_QUERY_KEY, NOTIFICATIONS_QUERY_KEY].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey })
        )
      ),
  });
  useEffect(() => {
    if (hasUnread && !isBusy && !isError) mutate();
  }, [hasUnread, isBusy, isError, mutate]);
}

export function useReportMessage(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...report }: { id: string; reason: string; details: string | null }) =>
      api.post(`${path(applicationId)}/${id}/report`, report),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: messagesKey(applicationId) }),
  });
}
