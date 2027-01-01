import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  ErrorCard,
  Fact,
  IconButton,
  Loading,
  Screen,
  SectionTitle,
  showError,
} from '../../components/common';
import { NewJobsHint, SearchJobCard, VerifiedBadge } from '../../components/jobs';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useCompany, useFollowedCompanies, useToggleFollow } from '../../hooks/useCompanies';
import { useSignedIn } from '../../hooks/useAuth';
import { jobsKeys, useInfiniteJobs } from '../../hooks/useJobs';
import { t, translate } from '../../i18n';
import { RootStackParamList } from '../../navigation/types';
import { useMembersOnly } from '../../navigation/useMembersOnly';
import { Company } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { shareLink } from '../../utils/share';

type Props = NativeStackScreenProps<RootStackParamList, 'Company'>;

export function CompanyScreen({ route }: Props) {
  const { data: company, isLoading, error, refetch, isRefetching } = useCompany(route.params.slug);
  const queryClient = useQueryClient();

  if (!company) {
    return (
      <Screen title={t('Company')}>
        {isLoading ? (
          <Loading />
        ) : (
          <ErrorCard
            message={extractErrorMessage(error, t('This company is not available.'))}
            onRetry={() => void refetch()}
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      title={t('Company')}
      onRefresh={() => {
        void refetch();
        void queryClient.invalidateQueries({ queryKey: jobsKeys.list({ company_id: company.id }) });
      }}
      isRefreshing={isRefetching}
      action={
        <IconButton
          icon="share-social-outline"
          label={t('Share')}
          onPress={() =>
            void shareLink([company.name], `/company/${encodeURIComponent(company.slug)}`)
          }
        />
      }
    >
      <Card style={styles.card}>
        <View style={styles.header}>
          <Avatar name={company.name} uri={company.logo_url} size={56} square />
          <View style={styles.flex}>
            <Text accessibilityRole="header" style={styles.title}>
              {company.name}
            </Text>
            {company.is_verified ? <VerifiedBadge /> : null}
          </View>
        </View>
        <Fact label={t('Industry')} value={company.industry && translate(company.industry)} />
        <Fact label={t('City')} value={company.city && translate(company.city)} />
        <Fact label={t('Employees')} value={company.company_size} />
        <Fact
          label={t('Website')}
          value={company.website?.replace(/^https?:\/\/(www\.)?|\/$/g, '')}
          onPress={() => void openWebsite(company.website as string)}
        />
        <FollowButton company={company} />
      </Card>

      {company.description ? (
        <>
          <SectionTitle>{t('About the company')}</SectionTitle>
          <Text style={styles.body}>{company.description}</Text>
        </>
      ) : null}

      <OpenJobs companyId={company.id} />
    </Screen>
  );
}

function FollowButton({ company }: { company: Company }) {
  const { data: followed } = useFollowedCompanies();
  const toggle = useToggleFollow();
  const membersOnly = useMembersOnly();
  const isVisitor = !useSignedIn();
  if (!followed && !isVisitor) return null;
  const follows = Boolean(followed?.some(({ id }) => id === company.id));
  return (
    <>
      <Button
        title={follows ? t('Stop following') : t('Follow')}
        variant={follows ? 'outline' : 'primary'}
        disabled={toggle.isPending}
        onPress={() => membersOnly('follow', () => toggle.mutate({ company, follow: !follows }))}
      />
      {follows ? (
        <NewJobsHint text={t('You hear about each new job of this company.')} />
      ) : (
        <Text style={styles.muted}>{t('Follow the company to hear about its new jobs.')}</Text>
      )}
    </>
  );
}

function OpenJobs({ companyId }: { companyId: string }) {
  const jobs = useInfiniteJobs({ company_id: companyId });
  const items = jobs.data?.pages.flatMap((page) => page.items);
  return (
    <>
      <SectionTitle>{t('Open jobs')}</SectionTitle>
      {jobs.isLoading ? <Loading /> : null}
      {jobs.error && !items ? (
        <ErrorCard
          message={extractErrorMessage(jobs.error)}
          onRetry={() => void jobs.refetch()}
        />
      ) : null}
      {items?.length === 0 ? (
        <Text style={styles.muted}>{t('This company has no open jobs now.')}</Text>
      ) : null}
      {items?.map((job) => <SearchJobCard key={job.id} job={job} />)}
      {jobs.hasNextPage ? (
        <Button
          title={t('Show more')}
          variant="outline"
          disabled={jobs.isFetchingNextPage}
          onPress={() => void jobs.fetchNextPage()}
        />
      ) : null}
    </>
  );
}

async function openWebsite(address: string) {
  await Linking.openURL(address).catch(() => showError(t('Could not open the website.')));
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xs },
  title: { fontSize: fontSize.lg + 1, fontFamily: fontFamily.bold, color: colors.text },
  body: { fontSize: fontSize.md, lineHeight: 23, color: colors.text },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
});
