import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { notificationsApi } from '../api';
import { NotificationPreferences } from '../types';

export const notificationsKeys = {
  all: ['notifications'] as const,
  list: ['notifications', 'list'] as const,
  unread: ['notifications', 'unread'] as const,
  preferences: ['notification-preferences'] as const,
};

const CHECK_EVERY = 2 * 60_000;

export function useUnreadCount(): number {
  const { data } = useQuery({
    queryKey: notificationsKeys.unread,
    queryFn: async () => (await notificationsApi.list(1, 1)).unread,
    refetchInterval: CHECK_EVERY,
  });
  return data ?? 0;
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: notificationsKeys.list,
    queryFn: ({ pageParam }) => notificationsApi.list(pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_next ? last.page + 1 : undefined),
  });
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    /** Without an id, everything is marked as read. */
    mutationFn: (id?: string) =>
      id ? notificationsApi.markRead(id) : notificationsApi.markAllRead(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationsKeys.all }),
  });
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: notificationsKeys.preferences,
    queryFn: notificationsApi.preferences,
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<NotificationPreferences>) =>
      notificationsApi.updatePreferences(changes),
    onSuccess: (saved) => queryClient.setQueryData(notificationsKeys.preferences, saved),
  });
}
