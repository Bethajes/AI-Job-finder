"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";

/** GET /meta/about. Each is empty until there is one. */
export interface About {
  terms_url: string | null;
  privacy_url: string | null;
  support_email: string | null;
}

/** The terms, and where people can ask for help. */
export function useAbout() {
  return useQuery({
    queryKey: ["about"],
    queryFn: async () => (await api.get<About>("/meta/about")).data,
    staleTime: 5 * 60_000,
  });
}
