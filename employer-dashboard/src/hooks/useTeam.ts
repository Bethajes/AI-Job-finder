"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";
import type { ReceivedInvitation, Team } from "@/types";

const INVITATIONS_KEY = ["invitations"];

export function useTeam(companyId: string) {
  return useQuery({
    queryKey: ["team", companyId],
    queryFn: async () => (await api.get<Team>(`/companies/me/${companyId}/team`)).data,
  });
}

function useTeamMutation(companyId: string, request: (input: string) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["team", companyId] }),
  });
}

export function useInvite(companyId: string) {
  return useTeamMutation(companyId, (email) =>
    api.post(`/companies/me/${companyId}/invitations`, { email })
  );
}

export function useCancelInvitation(companyId: string) {
  return useTeamMutation(companyId, (id) =>
    api.delete(`/companies/me/${companyId}/invitations/${id}`)
  );
}

export function useRemoveMember(companyId: string) {
  return useTeamMutation(companyId, (userId) =>
    api.delete(`/companies/me/${companyId}/members/${userId}`)
  );
}

/** After joining or leaving a company, nearly everything on screen changes. */
export function useLeaveCompany(companyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => api.delete(`/companies/me/${companyId}/members/${userId}`),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["team", companyId] });
      return queryClient.invalidateQueries();
    },
  });
}

export function useReceivedInvitations() {
  return useQuery({
    queryKey: INVITATIONS_KEY,
    queryFn: async () => (await api.get<ReceivedInvitation[]>("/companies/invitations")).data,
  });
}

export function useAnswerInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      api.post(`/companies/invitations/${id}/${accept ? "accept" : "decline"}`),
    onSettled: () => queryClient.invalidateQueries(),
  });
}
