import { NavigationProp } from '@react-navigation/native';

import { RootStackParamList } from './types';

/** Goes back to the tabs and opens the search there, optionally with a saved one. */
export function openJobs(
  navigation: Pick<NavigationProp<RootStackParamList>, 'navigate'>,
  search?: string,
) {
  navigation.navigate(
    'MainTabs',
    {
      screen: 'Jobs',
      // The time opens the search anew, also when it was changed there.
      params: search ? { search, opened: String(Date.now()) } : undefined,
    },
    // Without this, a second copy of the tabs would lie on top of the first.
    { pop: true },
  );
}
