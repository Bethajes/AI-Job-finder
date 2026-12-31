import { zodResolver } from '@hookform/resolvers/zod';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { useForm } from 'react-hook-form';

import { FormField } from '../../components/common';
import { EntryScreen, withEntry } from '../../components/profile/EntryScreen';
import { FormSelect } from '../../components/profile/FormSelect';
import { WithProfile } from '../../components/profile/WithProfile';
import { useSaveProfile } from '../../hooks/useSaveProfile';
import { t } from '../../i18n';
import { RootStackParamList } from '../../navigation/types';
import { Education } from '../../types';
import { yearOptions } from '../../utils/format';
import { EducationFormValues, educationSchema } from '../../utils/validators';

const TITLE = 'Education';

export function EducationScreen({
  route,
}: NativeStackScreenProps<RootStackParamList, 'Education'>) {
  return (
    <WithProfile title={t(TITLE)}>
      {(profile) => <EducationForm list={profile.education ?? []} index={route.params?.index} />}
    </WithProfile>
  );
}

function EducationForm({ list, index }: { list: Education[]; index?: number }) {
  const entry = index === undefined ? undefined : list[index];
  const { save, isPending, error } = useSaveProfile();
  const { control, handleSubmit } = useForm<EducationFormValues>({
    resolver: zodResolver(educationSchema),
    defaultValues: {
      institution: entry?.institution ?? '',
      degree: entry?.degree ?? '',
      field_of_study: entry?.field_of_study ?? '',
      start_year: String(entry?.start_year ?? ''),
      end_year: String(entry?.end_year ?? ''),
    },
  });

  const submit = handleSubmit((values) =>
    save({
      education: withEntry(list, index, {
        institution: values.institution,
        degree: values.degree,
        field_of_study: values.field_of_study || null,
        start_year: Number(values.start_year) || null,
        end_year: Number(values.end_year) || null,
      }),
    }),
  );

  const thisYear = new Date().getFullYear();
  return (
    <EntryScreen
      title={t(TITLE)}
      error={error}
      isSaving={isPending}
      onSave={() => void submit()}
      onRemove={entry && (() => void save({ education: withEntry(list, index) }))}
    >
      <FormField
        control={control}
        name="institution"
        label={t('School or university')}
        autoCapitalize="words"
      />
      <FormField
        control={control}
        name="degree"
        label={t('Degree or certificate')}
        placeholder={t('For example: BSc, TVET Level IV')}
      />
      <FormField control={control} name="field_of_study" label={t('Field of study')} />
      <FormSelect
        control={control}
        name="start_year"
        label={t('Start year')}
        options={yearOptions(1960, thisYear)}
      />
      <FormSelect
        control={control}
        name="end_year"
        label={t('End year, or expected')}
        options={yearOptions(1960, thisYear + 8)}
      />
    </EntryScreen>
  );
}
