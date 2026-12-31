import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { authApi } from '../../api';
import {
  Avatar,
  Button,
  Card,
  Chip,
  Chips,
  ErrorCard,
  Loading,
  MenuRow,
  Screen,
  SectionTitle,
  confirm,
  showError,
  showMessage,
} from '../../components/common';
import { CompletenessCard } from '../../components/profile/CompletenessCard';
import { labelOf } from '../../constants/labels';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useRequireAuth } from '../../hooks/useAuth';
import {
  useCompleteness,
  useProfile,
  useRemovePhoto,
  useResumes,
  useUploadPhoto,
} from '../../hooks/useProfile';
import { pickPhoto } from '../../services/fileUpload';
import { SeekerProfile } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { formatMonth } from '../../utils/format';

export function ProfileScreen() {
  const navigation = useNavigation();
  const { user, logout, refreshUserProfile } = useRequireAuth();
  const profile = useProfile();
  const completeness = useCompleteness();
  const resumes = useResumes();
  const name = `${user.first_name} ${user.last_name}`;

  const refresh = () => {
    void refreshUserProfile().catch(() => undefined);
    for (const query of [profile, completeness, resumes]) void query.refetch();
  };

  const signOut = async () => {
    const confirmed = await confirm({
      title: 'Sign out?',
      message: 'You will need your password to sign in again.',
      confirmLabel: 'Sign out',
    });
    if (confirmed) await logout();
  };

  return (
    <Screen title="Profile" back={false} onRefresh={refresh} isRefreshing={profile.isRefetching}>
      <Card style={styles.card}>
        <View style={styles.header}>
          <Avatar name={name} uri={profile.data?.profile_picture_url} size={72} />
          <View style={styles.flex}>
            <Text accessibilityRole="header" style={styles.name}>
              {name}
            </Text>
            <Text style={styles.text}>{profile.data?.title ?? 'No profession yet'}</Text>
            <Text style={styles.muted}>
              {[user.email, user.phone, profile.data?.city].filter(Boolean).join('\n')}
            </Text>
          </View>
        </View>
        <PhotoButtons hasPhoto={Boolean(profile.data?.profile_picture_url)} />
        {profile.data?.bio ? <Text style={styles.text}>{profile.data.bio}</Text> : null}
        <Button title="Edit" variant="outline" onPress={() => navigation.navigate('Personal')} />
      </Card>

      {user.is_verified ? null : <VerifyEmailCard email={user.email} />}
      {completeness.data ? <CompletenessCard {...completeness.data} /> : null}

      {profile.data ? (
        <Background profile={profile.data} />
      ) : profile.isLoading ? (
        <Loading />
      ) : (
        <ErrorCard message={extractErrorMessage(profile.error)} onRetry={refresh} />
      )}

      <Card>
        <MenuRow
          icon="document-text-outline"
          label="Your CVs"
          detail={
            resumes.data?.length
              ? (resumes.data.find((item) => item.is_default) ?? resumes.data[0]).file_name
              : 'Add a CV to apply faster'
          }
          onPress={() => navigation.navigate('Resumes')}
        />
        <MenuRow
          icon="bookmark-outline"
          label="Saved jobs"
          onPress={() => navigation.navigate('SavedJobs')}
        />
        <MenuRow
          icon="settings-outline"
          label="Settings"
          detail="Notifications, password, account"
          onPress={() => navigation.navigate('Settings')}
        />
      </Card>
      <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}

function PhotoButtons({ hasPhoto }: { hasPhoto: boolean }) {
  const upload = useUploadPhoto();
  const remove = useRemovePhoto();

  const attempt = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (failure) {
      showError(extractErrorMessage(failure));
    }
  };
  const change = () =>
    attempt(async () => {
      const photo = await pickPhoto();
      if (photo) await upload.mutateAsync(photo);
    });

  return (
    <View style={styles.row}>
      <Button
        title={hasPhoto ? 'Change photo' : 'Add a photo'}
        variant="ghost"
        fullWidth={false}
        loading={upload.isPending}
        onPress={() => void change()}
      />
      {hasPhoto ? (
        <Button
          title="Remove photo"
          variant="ghost"
          fullWidth={false}
          loading={remove.isPending}
          onPress={() => void attempt(() => remove.mutateAsync(undefined))}
        />
      ) : null}
    </View>
  );
}

function VerifyEmailCard({ email }: { email: string }) {
  const resend = async () => {
    try {
      showMessage((await authApi.resendVerification()).message);
    } catch (failure) {
      showError(extractErrorMessage(failure));
    }
  };
  return (
    <Card style={styles.card}>
      <Text style={styles.text}>Confirm your email address with the link we sent to {email}.</Text>
      <Button
        title="Send the link again"
        variant="outline"
        fullWidth={false}
        onPress={() => void resend()}
      />
    </Card>
  );
}

function Background({ profile }: { profile: SeekerProfile }) {
  const navigation = useNavigation();
  const { skills, languages, work_experience: jobs, education } = profile;
  return (
    <>
      <SectionTitle action="Edit" onAction={() => navigation.navigate('Skills')}>
        Skills and languages
      </SectionTitle>
      {skills?.length || languages?.length ? (
        <Chips>
          {skills?.map((skill) => <Chip key={skill} label={skill} />)}
          {languages?.map(({ name, proficiency }) => (
            <Chip key={`language-${name}`} label={`${name}, ${labelOf(proficiency).toLowerCase()}`} />
          ))}
        </Chips>
      ) : (
        <Text style={styles.muted}>Skills help us to tell you about jobs that fit.</Text>
      )}

      <SectionTitle action="Add" onAction={() => navigation.navigate('Experience')}>
        Work experience
      </SectionTitle>
      {jobs?.map((job, index) => (
        <Entry
          key={index}
          title={job.job_title}
          subtitle={job.company}
          detail={`${formatMonth(job.start_date ?? '')} to ${
            job.end_date ? formatMonth(job.end_date) : 'now'
          }`}
          onPress={() => navigation.navigate('Experience', { index })}
        />
      ))}

      <SectionTitle action="Add" onAction={() => navigation.navigate('Education')}>
        Education
      </SectionTitle>
      {education?.map((item, index) => (
        <Entry
          key={index}
          title={[item.degree, item.field_of_study].filter(Boolean).join(', ')}
          subtitle={item.institution}
          detail={[item.start_year, item.end_year].filter(Boolean).join(' to ')}
          onPress={() => navigation.navigate('Education', { index })}
        />
      ))}
    </>
  );
}

function Entry({
  title,
  subtitle,
  detail,
  onPress,
}: {
  title: string;
  subtitle: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${title}`} onPress={onPress}>
      <Card>
        <Text style={styles.entryTitle}>{title}</Text>
        <Text style={styles.text}>{subtitle}</Text>
        {detail ? <Text style={styles.muted}>{detail}</Text> : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.sm + 4 },
  header: { flexDirection: 'row', gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.lg },
  name: { fontSize: fontSize.lg + 1, fontFamily: fontFamily.bold, color: colors.text },
  text: { fontSize: fontSize.md, lineHeight: 22, color: colors.text },
  muted: { fontSize: fontSize.sm, lineHeight: 19, color: colors.textMuted },
  entryTitle: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
});
