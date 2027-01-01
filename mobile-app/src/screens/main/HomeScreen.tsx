import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card, Screen, SectionTitle } from '../../components/common';
import { LatestJobs, NoRecommendations, SearchJobCard } from '../../components/jobs';
import { NotificationsButton } from '../../components/NotificationsButton';
import { CompletenessCard } from '../../components/profile/CompletenessCard';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useApplicationsSummary } from '../../hooks/useApplications';
import { useAuth } from '../../hooks/useAuth';
import { useLatestJobs, useRecommendedJobs } from '../../hooks/useJobs';
import { useCompleteness } from '../../hooks/useProfile';
import { useInfiniteSavedJobs } from '../../hooks/useSavedJobs';
import { t } from '../../i18n';
import { MainTabParamList } from '../../navigation/types';

const RECOMMENDED = 3;

export function HomeScreen({ navigation }: BottomTabScreenProps<MainTabParamList, 'Home'>) {
  const { user } = useAuth();
  const root = useNavigation();
  const jobs = useLatestJobs(5);
  const recommended = useRecommendedJobs();
  const best = recommended.data?.pages[0];
  const summary = useApplicationsSummary();
  const saved = useInfiniteSavedJobs();
  const completeness = useCompleteness();

  const refresh = () => {
    for (const query of [jobs, recommended, summary, saved, completeness]) void query.refetch();
  };

  return (
    <Screen
      title={t('Hello, {name}', { name: user?.first_name ?? '' })}
      back={false}
      action={<NotificationsButton />}
      onRefresh={refresh}
      isRefreshing={jobs.isRefetching}
    >
      <View style={styles.numbers}>
        <Number
          label={t('In progress')}
          value={summary.data?.active}
          onPress={() => navigation.navigate('Applications')}
        />
        <Number
          label={t('Interviews')}
          value={summary.data && (summary.data.by_status.interviewed ?? 0)}
          onPress={() => navigation.navigate('Applications')}
        />
        <Number
          label={t('Saved jobs')}
          value={saved.data?.pages[0].total}
          onPress={() => root.navigate('SavedJobs')}
        />
      </View>

      {completeness.data ? <CompletenessCard {...completeness.data} /> : null}

      {/* On an error the latest jobs below still help, and they show the error if it is general. */}
      {best ? (
        <>
          <SectionTitle
            action={best.total > RECOMMENDED ? t('See all') : undefined}
            onAction={() => root.navigate('RecommendedJobs')}
          >
            {t('Jobs that fit you')}
          </SectionTitle>
          {best.items.length ? (
            best.items.slice(0, RECOMMENDED).map((job) => <SearchJobCard key={job.id} job={job} />)
          ) : (
            <NoRecommendations needsProfile={best.needs_profile} />
          )}
        </>
      ) : null}

      <LatestJobs
        jobs={jobs}
        onSeeAll={() => navigation.navigate('Jobs')}
        onRetry={refresh}
      />
    </Screen>
  );
}

function Number({
  label,
  value,
  onPress,
}: {
  label: string;
  value?: number;
  onPress: () => void;
}) {
  return (
    <Card style={styles.number}>
      <Text
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? t('Loading…')}`}
        onPress={onPress}
        style={styles.numberValue}
      >
        {value ?? '–'}
      </Text>
      <Text style={styles.numberLabel} onPress={onPress}>
        {label}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', gap: spacing.sm },
  number: { flex: 1, padding: spacing.sm + 4 },
  numberValue: { fontSize: fontSize.xl, fontFamily: fontFamily.bold, color: colors.text },
  numberLabel: { fontSize: fontSize.sm, color: colors.textMuted },
});
