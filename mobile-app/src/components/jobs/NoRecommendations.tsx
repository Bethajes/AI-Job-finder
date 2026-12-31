import { useNavigation } from '@react-navigation/native';
import React from 'react';

import { t } from '../../i18n';
import { StateCard } from '../common';

/** What to do when no job can be recommended. */
export function NoRecommendations({ needsProfile }: { needsProfile: boolean }) {
  const navigation = useNavigation();
  return needsProfile ? (
    <StateCard
      icon="sparkles-outline"
      title={t('Which jobs fit you?')}
      message={t('Add your skills and your profession, and we show the jobs that ask for them.')}
      action={t('Go to my skills')}
      onAction={() => navigation.navigate('Skills')}
    />
  ) : (
    <StateCard
      icon="briefcase-outline"
      title={t('No jobs fit your profile yet')}
      message={t('More skills in your profile find more jobs.')}
      action={t('Go to my skills')}
      onAction={() => navigation.navigate('Skills')}
    />
  );
}
