import { NavigationProp } from '@react-navigation/native';

import { AppNotification } from '../types';
import { RootStackParamList } from './types';

/** Opens the screen that a notification or push message is about. */
export function openNews(
  navigation: Pick<NavigationProp<RootStackParamList>, 'navigate'>,
  type: string | undefined,
  { application_id, job_id }: AppNotification['data'],
) {
  if (application_id) {
    navigation.navigate(type === 'new_message' ? 'Messages' : 'ApplicationDetail', {
      applicationId: application_id,
    });
  } else if (job_id) {
    navigation.navigate('JobDetail', { jobId: job_id });
  }
}
