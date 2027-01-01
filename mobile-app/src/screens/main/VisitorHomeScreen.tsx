import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { LegalLinks } from '../../components/AcceptTerms';
import { Button, Card, Screen } from '../../components/common';
import { LatestJobs } from '../../components/jobs';
import { LanguageChoice } from '../../components/LanguageChoice';
import { EMPLOYER_APP_URL } from '../../config';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useAbout } from '../../hooks/useAbout';
import { useLatestJobs } from '../../hooks/useJobs';
import { t } from '../../i18n';
import { MainTabParamList } from '../../navigation/types';
import { openPage } from '../../utils/openPage';

/** The first screen for people who have no account yet, or are not signed in. */
export function VisitorHomeScreen({ navigation }: BottomTabScreenProps<MainTabParamList, 'Home'>) {
  const root = useNavigation();
  const jobs = useLatestJobs(5);
  const { data: about } = useAbout();
  const refresh = () => void jobs.refetch();

  return (
    <Screen
      title="JobFinder"
      back={false}
      onRefresh={refresh}
      isRefreshing={jobs.isRefetching}
    >
      <LanguageChoice />
      <Card style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          {t('Find your next job')}
        </Text>
        <Text style={styles.text}>
          {t('Look at all jobs without an account. Create one to apply, save jobs and hear about new ones. It is free.')}
        </Text>
        <Button title={t('Create account')} onPress={() => root.navigate('Register')} />
        <Button title={t('Sign in')} variant="outline" onPress={() => root.navigate('Login')} />
      </Card>

      <LatestJobs jobs={jobs} onSeeAll={() => navigation.navigate('Jobs')} onRetry={refresh} />

      <Button
        title={t('Open the help page')}
        variant="ghost"
        onPress={() => openPage(`${EMPLOYER_APP_URL}/help`)}
      />
      <LegalLinks about={about} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm + 4 },
  title: { fontSize: fontSize.lg, fontFamily: fontFamily.bold, color: colors.text },
  text: { fontSize: fontSize.md, lineHeight: 22, color: colors.textMuted },
});
