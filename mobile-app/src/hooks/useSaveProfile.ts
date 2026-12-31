import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';

import { SeekerProfileUpdate } from '../types';
import { extractErrorMessage } from '../utils/errors';
import { useUpdateProfile } from './useProfile';

/** Saves part of the profile and goes back, or keeps the error to show in the form. */
export function useSaveProfile() {
  const navigation = useNavigation();
  const { mutateAsync, isPending } = useUpdateProfile();
  const [error, setError] = useState<string | null>(null);

  const save = async (changes: SeekerProfileUpdate, before?: () => Promise<unknown>) => {
    setError(null);
    try {
      await before?.();
      await mutateAsync(changes);
      navigation.goBack();
    } catch (failure) {
      setError(extractErrorMessage(failure));
    }
  };

  return { save, isPending, error };
}
