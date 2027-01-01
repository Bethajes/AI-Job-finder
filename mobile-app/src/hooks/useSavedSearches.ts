import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { savedSearchesApi } from '../api';
import { useSignedIn } from './useAuth';

const KEY = ['saved-searches'];

export function useSavedSearches() {
  return useQuery({
    queryKey: KEY,
    queryFn: savedSearchesApi.list,
    enabled: useSignedIn(),
    staleTime: 60_000,
  });
}

function useSearchMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export const useSaveSearch = () => useSearchMutation(savedSearchesApi.save);
export const useRemoveSearch = () => useSearchMutation(savedSearchesApi.remove);
