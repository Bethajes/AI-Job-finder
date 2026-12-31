import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

const ONE_DAY = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, gcTime: ONE_DAY, refetchOnWindowFocus: false },
  },
});

/** Public data only: nothing about the person is written to plain storage. */
const KEPT_OFFLINE = ['jobs', 'reference'];

/** Keeps jobs that were already seen, for when the connection is slow or gone. */
export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'offline-jobs' }),
  maxAge: ONE_DAY,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' && KEPT_OFFLINE.includes(String(query.queryKey[0])),
  },
};
