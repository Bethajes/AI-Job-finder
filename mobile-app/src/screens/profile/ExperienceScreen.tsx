import { zodResolver } from '@hookform/resolvers/zod';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { FormField } from '../../components/common';
import { EntryScreen, withEntry } from '../../components/profile/EntryScreen';
import { FormSelect } from '../../components/profile/FormSelect';
import { SwitchRow } from '../../components/profile/SwitchRow';
import { WithProfile } from '../../components/profile/WithProfile';
import { spacing } from '../../constants/theme';
import { useSaveProfile } from '../../hooks/useSaveProfile';
import { t } from '../../i18n';
import { RootStackParamList } from '../../navigation/types';
import { WorkExperience } from '../../types';
import { MONTH_OPTIONS, yearOptions } from '../../utils/format';
import { ExperienceFormValues, experienceSchema } from '../../utils/validators';

const TITLE = 'Work experience';

export function ExperienceScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, 'Experience'>) {
  return (
    <WithProfile title={t(TITLE)}>
      {(profile) => (
        <ExperienceForm list={profile.work_experience ?? []} index={route.params?.index} />
      )}
    </WithProfile>
  );
}

function ExperienceForm({ list, index }: { list: WorkExperience[]; index?: number }) {
  const entry = index === undefined ? undefined : list[index];
  const [startYear = '', startMonth = ''] = entry?.start_date?.split('-') ?? [];
  const [endYear = '', endMonth = ''] = entry?.end_date?.split('-') ?? [];
  const { save, isPending, error } = useSaveProfile();
  const { control, handleSubmit } = useForm<ExperienceFormValues>({
    resolver: zodResolver(experienceSchema),
    defaultValues: {
      job_title: entry?.job_title ?? '',
      company: entry?.company ?? '',
      location: entry?.location ?? '',
      start_month: startMonth,
      start_year: startYear,
      is_current: entry !== undefined && !entry.end_date,
      end_month: endMonth,
      end_year: endYear,
      description: entry?.description ?? '',
    },
  });
  const isCurrent = useWatch({ control, name: 'is_current' });
  const years = yearOptions(1960, new Date().getFullYear());

  const submit = handleSubmit((values) =>
    save({
      work_experience: withEntry(list, index, {
        job_title: values.job_title,
        company: values.company,
        location: values.location || null,
        start_date: `${values.start_year}-${values.start_month}`,
        end_date: values.is_current ? null : `${values.end_year}-${values.end_month}`,
        description: values.description || null,
      }),
    }),
  );

  return (
    <EntryScreen
      title={t(TITLE)}
      error={error}
      isSaving={isPending}
      onSave={() => void submit()}
      onRemove={entry && (() => void save({ work_experience: withEntry(list, index) }))}
    >
      <FormField control={control} name="job_title" label={t('Job title')} />
      <FormField control={control} name="company" label={t('Company')} autoCapitalize="words" />
      <FormField control={control} name="location" label={t('Place')} />
      <View style={styles.row}>
        <View style={styles.half}>
          <FormSelect
            control={control}
            name="start_month"
            label={t('Start month')}
            options={MONTH_OPTIONS}
          />
        </View>
        <View style={styles.half}>
          <FormSelect control={control} name="start_year" label={t('Start year')} options={years} />
        </View>
      </View>
      <Controller
        control={control}
        name="is_current"
        render={({ field }) => (
          <SwitchRow label={t('I still work here')} value={field.value} onChange={field.onChange} />
        )}
      />
      {isCurrent ? null : (
        <View style={styles.row}>
          <View style={styles.half}>
            <FormSelect
              control={control}
              name="end_month"
              label={t('End month')}
              options={MONTH_OPTIONS}
            />
          </View>
          <View style={styles.half}>
            <FormSelect control={control} name="end_year" label={t('End year')} options={years} />
          </View>
        </View>
      )}
      <FormField
        control={control}
        name="description"
        label={t('What did you do?')}
        multiline
        maxLength={2000}
      />
    </EntryScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
});
