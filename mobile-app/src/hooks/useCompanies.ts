import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { companiesApi } from '../api';
import { showError } from '../components/common/Dialogs';
import { Company } from '../types';
import { extractErrorMessage } from '../utils/errors';
import { useSignedIn } from './useAuth';

const FOLLOWED = ['followed-companies'];

export function useCompany(slug: string) {
  return useQuery({
    queryKey: ['companies', slug],
    queryFn: () => companiesApi.get(slug),
    staleTime: 60_000,
  });
}

export function useFollowedCompanies() {
  return useQuery({
    queryKey: FOLLOWED,
    queryFn: companiesApi.followed,
    enabled: useSignedIn(),
    staleTime: 60_000,
  });
}

/** Shows the change at once, and takes it back when it did not work. */
export function useToggleFollow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ company, follow }: { company: Company; follow: boolean }) =>
      follow ? companiesApi.follow(company.id) : companiesApi.unfollow(company.id),
    onMutate: async ({ company, follow }) => {
      await queryClient.cancelQueries({ queryKey: FOLLOWED });
      const previous = queryClient.getQueryData<Company[]>(FOLLOWED);
      queryClient.setQueryData<Company[]>(FOLLOWED, (old) => {
        const others = old?.filter(({ id }) => id !== company.id) ?? [];
        return follow ? [company, ...others] : others;
      });
      return { previous };
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(FOLLOWED, context?.previous);
      showError(extractErrorMessage(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: FOLLOWED }),
  });
}
