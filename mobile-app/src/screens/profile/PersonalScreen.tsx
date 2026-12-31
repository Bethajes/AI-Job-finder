import { zodResolver } from '@hookform/resolvers/zod';
import React from 'react';
import { Controller, useForm } from 'react-hook-form';

import { authApi } from '../../api';
import { Button, FormError, FormField, Screen, Select } from '../../components/common';
import { WithProfile } from '../../components/profile/WithProfile';
import { useRequireAuth } from '../../hooks/useAuth';
import { useReference } from '../../hooks/useProfile';
import { useSaveProfile } from '../../hooks/useSaveProfile';
import { t } from '../../i18n';
import { SeekerProfile } from '../../types';
import { PersonalFormValues, personalSchema } from '../../utils/validators';

const TITLE = 'About you';

export function PersonalScreen() {
  return (
    <WithProfile title={t(TITLE)}>{(profile) => <PersonalForm profile={profile} />}</WithProfile>
  );
}

function PersonalForm({ profile }: { profile: SeekerProfile }) {
  const { user, refreshUserProfile } = useRequireAuth();
  const { save, isPending, error } = useSaveProfile();
  const { cities } = useReference();
  const { control, handleSubmit, formState } = useForm<PersonalFormValues>({
    resolver: zodResolver(personalSchema),
    defaultValues: {
      first_name: user.first_name,
      last_name: user.last_name,
      phone: user.phone ?? '',
      title: profile.title ?? '',
      city: profile.city ?? '',
      experience_years: String(profile.experience_years ?? ''),
      bio: profile.bio ?? '',
    },
  });

  const submit = handleSubmit((values) =>
    save(
      {
        title: values.title || null,
        city: values.city || null,
        bio: values.bio || null,
        experience_years: values.experience_years ? Number(values.experience_years) : null,
      },
      async () => {
        await authApi.updateAccount({
          first_name: values.first_name,
          last_name: values.last_name,
          phone: values.phone || null,
        });
        await refreshUserProfile();
      },
    ),
  );

  return (
    <Screen
      title={t(TITLE)}
      form
      footer={
        <Button
          title={t('Save')}
          onPress={() => void submit()}
          loading={isPending || formState.isSubmitting}
        />
      }
    >
      <FormField control={control} name="first_name" label={t('First name')} autoCapitalize="words" />
      <FormField control={control} name="last_name" label={t('Last name')} autoCapitalize="words" />
      <FormField
        control={control}
        name="phone"
        label={t('Phone')}
        placeholder="0911 23 45 67"
        keyboardType="phone-pad"
      />
      <FormField
        control={control}
        name="title"
        label={t('Profession')}
        placeholder={t('For example: Accountant')}
      />
      <Controller
        control={control}
        name="city"
        render={({ field, fieldState }) => (
          <Select
            label={t('City')}
            value={field.value}
            options={cities}
            allowOther
            onChange={(value) => field.onChange(value ?? '')}
            error={fieldState.error?.message}
          />
        )}
      />
      <FormField
        control={control}
        name="experience_years"
        label={t('Years of experience')}
        hint={t('Enter 0 if you are looking for your first job')}
        keyboardType="number-pad"
      />
      <FormField
        control={control}
        name="bio"
        label={t('Summary')}
        placeholder={t('What do you do well, and what are you looking for?')}
        multiline
        maxLength={2000}
      />
      <FormError message={error} />
    </Screen>
  );
}
