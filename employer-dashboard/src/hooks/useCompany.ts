"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";
import type { CompanyProfile, ReferenceData } from "@/types";

export const COMPANY_QUERY_KEY = ["company"];

export function useMyCompanies() {
  const { user } = useAuth();
  return useQuery({
    queryKey: COMPANY_QUERY_KEY,
    queryFn: async () => (await api.get<CompanyProfile[]>("/companies/me")).data,
    enabled: user?.role === "employer",
  });
}

export interface CompanyPayload {
  name: string;
  description: string | null;
  industry: string | null;
  company_size: string | null;
  website: string | null;
  city: string | null;
  country: string | null;
  address: string | null;
}

/** Keeps the cached list in step with the company that the API returned. */
function useCompanyMutation<T>(request: (input: T) => Promise<CompanyProfile>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (saved) => {
      queryClient.setQueryData<CompanyProfile[]>(COMPANY_QUERY_KEY, (list = []) =>
        list.some((company) => company.id === saved.id)
          ? list.map((company) => (company.id === saved.id ? saved : company))
          : [...list, saved]
      );
    },
  });
}

export function useCreateCompany() {
  return useCompanyMutation(
    async (data: CompanyPayload) => (await api.post<CompanyProfile>("/companies", data)).data
  );
}

export function useUpdateCompany(companyId: string) {
  return useCompanyMutation(
    async (data: CompanyPayload) =>
      (await api.patch<CompanyProfile>(`/companies/me/${companyId}`, data)).data
  );
}

export function useCompanyLogo(companyId: string) {
  return useCompanyMutation(async (file: File | null) => {
    const url = `/companies/me/${companyId}/logo`;
    if (!file) return (await api.delete<CompanyProfile>(url)).data;
    const body = new FormData();
    body.append("file", file);
    // Undefined lets the browser add the multipart boundary itself.
    return (await api.put<CompanyProfile>(url, body, { headers: { "Content-Type": undefined } }))
      .data;
  });
}

export function useRequestVerification(companyId: string) {
  return useCompanyMutation(
    async (data: { registration_number: string; note: string | null }) =>
      (await api.post<CompanyProfile>(`/companies/me/${companyId}/verification`, data)).data
  );
}

/** Suggestions for pickers. Forms work without them. */
export function useReferenceData() {
  return useQuery({
    queryKey: ["reference"],
    queryFn: async () => (await api.get<ReferenceData>("/meta/reference")).data,
    staleTime: Infinity,
  });
}
