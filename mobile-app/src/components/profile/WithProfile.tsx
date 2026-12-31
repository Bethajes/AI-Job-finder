import React from 'react';

import { useProfile } from '../../hooks/useProfile';
import { SeekerProfile } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { ErrorCard, Loading, Screen } from '../common';

/** Forms start with the saved profile, so they wait until it is there. */
export function WithProfile({
  title,
  children,
}: {
  title: string;
  children: (profile: SeekerProfile) => React.ReactNode;
}) {
  const { data, isLoading, error, refetch } = useProfile();
  if (data) return children(data);
  return (
    <Screen title={title}>
      {isLoading ? (
        <Loading />
      ) : (
        <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />
      )}
    </Screen>
  );
}
