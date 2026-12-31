"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { getApiErrorMessage } from "@/lib/api";
import type { Page } from "@/types";

export type Filters = Record<string, string | number | boolean | undefined>;

/** One page of a list, for example `useAdminList<UserRow>("users", filters)`. */
export function useAdminList<T>(resource: string, filters: Filters) {
  // An empty choice in a filter means "do not filter".
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ""));
  return useQuery({
    queryKey: ["admin", resource, params],
    queryFn: async () => (await api.get<Page<T>>(`/admin/${resource}`, { params })).data,
    placeholderData: (previous) => previous,
  });
}

/** One record or report, for example `useAdminItem<UserDetail>("users/" + id)`. */
export function useAdminItem<T>(path: string) {
  return useQuery({
    queryKey: ["admin", path],
    queryFn: async () => (await api.get<T>(`/admin/${path}`)).data,
  });
}

interface ActionRequest {
  method: "post" | "patch" | "delete";
  path: string;
  data?: object;
  /** Shown when it worked. */
  done: string;
}

/** Any change. Everything on screen is loaded again, because one change shows in several places. */
export function useAdminAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, data }: ActionRequest) =>
      api.request({ method, url: `/admin/${path}`, data }),
    onSuccess: (_response, { done }) => {
      toast.success(done);
      return queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });
}
