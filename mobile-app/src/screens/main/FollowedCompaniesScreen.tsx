import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar, Card, ErrorCard, Loading, Screen, StateCard } from '../../components/common';
import { NewJobsHint } from '../../components/jobs';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useFollowedCompanies } from '../../hooks/useCompanies';
import { t, translate } from '../../i18n';
import { openJobs } from '../../navigation/openJobs';
import { extractErrorMessage } from '../../utils/errors';

export function FollowedCompaniesScreen() {
  const navigation = useNavigation();
  const { data, isLoading, error, refetch, isRefetching } = useFollowedCompanies();

  return (
    <Screen
      title={t('Companies you follow')}
      onRefresh={() => void refetch()}
      isRefreshing={isRefetching}
    >
      {isLoading ? <Loading /> : null}
      {error && !data ? (
        <ErrorCard message={extractErrorMessage(error)} onRetry={() => void refetch()} />
      ) : null}
      {data?.length === 0 ? (
        <StateCard
          icon="business-outline"
          title={t('You follow no companies')}
          message={t('Open a job, tap the name of the company, then tap “Follow”.')}
          action={t('Find jobs')}
          onAction={() => openJobs(navigation)}
        />
      ) : null}
      {data?.length ? (
        <NewJobsHint text={t('You hear about each new job of these companies.')} />
      ) : null}
      {data?.map((company) => (
        <Pressable
          key={company.id}
          accessibilityRole="button"
          accessibilityLabel={company.name}
          onPress={() => navigation.navigate('Company', { slug: company.slug })}
        >
          <Card style={styles.card}>
            <Avatar name={company.name} uri={company.logo_url} square />
            <View style={styles.flex}>
              <Text style={styles.name}>{company.name}</Text>
              <Text style={styles.muted}>
                {[
                  company.city && translate(company.city),
                  t('Open jobs: {count}', { count: company.open_jobs }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  muted: { marginTop: 2, fontSize: fontSize.sm, color: colors.textMuted },
});
