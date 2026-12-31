import {
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';

import { messagesApi } from '../api';
import { showError } from '../components/common';
import { extractErrorMessage } from '../utils/errors';
import { applicationsKeys } from './useApplications';
import { notificationsKeys } from './useNotifications';

const CHECK_EVERY = 10_000;

const messagesKey = (applicationId: string) => ['messages', applicationId];

/** Looks for new messages while the conversation is on the screen. */
export function useMessages(applicationId: string) {
  return useInfiniteQuery({
    queryKey: messagesKey(applicationId),
    queryFn: ({ pageParam }) => messagesApi.list(applicationId, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_next ? last.page + 1 : undefined),
    refetchInterval: CHECK_EVERY,
    staleTime: 0,
  });
}

export function useSendMessage(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => messagesApi.send(applicationId, body),
    onSettled: () => queryClient.invalidateQueries({ queryKey: messagesKey(applicationId) }),
  });
}

/** Ends the messages with this company, or allows them again. */
export function useBlockMessages(applicationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (blocked: boolean) => messagesApi.setBlocked(applicationId, blocked),
    // For every application to this company.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['messages'] }),
    onError: (error) => showError(extractErrorMessage(error)),
  });
}

/** Tells the employer that their messages were seen, and clears the counters. */
export function useMarkMessagesRead(applicationId: string, hasUnread: boolean) {
  const queryClient = useQueryClient();
  const mutationKey = ['read', applicationId];
  const isBusy = useIsMutating({ mutationKey }) > 0;
  const { mutate, isError } = useMutation({
    mutationKey,
    mutationFn: () => messagesApi.markRead(applicationId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: messagesKey(applicationId) }),
        queryClient.invalidateQueries({ queryKey: applicationsKeys.all }),
        queryClient.invalidateQueries({ queryKey: notificationsKeys.all }),
      ]),
  });
  useEffect(() => {
    if (hasUnread && !isBusy && !isError) mutate();
  }, [hasUnread, isBusy, isError, mutate]);
}

export function useReportMessage(applicationId: string) {
  const queryClient = useQueryClient();
  return async (messageId: string, reason: string, details: string) => {
    await messagesApi.report(applicationId, messageId, reason, details);
    await queryClient.invalidateQueries({ queryKey: messagesKey(applicationId) });
  };
}
