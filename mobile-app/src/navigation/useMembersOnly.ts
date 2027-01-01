import { useNavigation } from '@react-navigation/native';

import { useSignedIn } from '../hooks/useAuth';
import { RegisterReason } from './types';

/**
 * Everybody can look at jobs. What needs an account runs at once for who has one,
 * and asks visitors to register. Afterwards they are back on the same screen.
 */
export function useMembersOnly() {
  const isSignedIn = useSignedIn();
  const navigation = useNavigation();
  return (why: RegisterReason, action: () => void) =>
    isSignedIn ? action() : navigation.navigate('Register', { why });
}
