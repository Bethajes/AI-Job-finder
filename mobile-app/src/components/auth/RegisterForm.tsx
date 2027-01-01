import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AcceptTerms } from '../AcceptTerms';
import { Button, FormError, FormField } from '../common';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { useAbout } from '../../hooks/useAbout';
import { t, Text as Phrase } from '../../i18n';
import { RegisterFormValues, registerSchema } from '../../utils/validators';

interface RegisterFormProps {
  onSubmit: (values: RegisterFormValues, acceptsTerms: boolean) => Promise<void>;
  loading?: boolean;
  error?: string | null;
}

const roleOptions: {
  value: RegisterFormValues['role'];
  label: Phrase;
  description: Phrase;
}[] = [
  { value: 'job_seeker', label: 'Job seeker', description: 'Find and apply for jobs' },
  { value: 'employer', label: 'Employer', description: 'Post jobs and find people' },
];

export function RegisterForm({ onSubmit, loading = false, error }: RegisterFormProps) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      password: '',
      role: 'job_seeker' as RegisterFormValues['role'],
    },
    mode: 'onTouched',
  });
  const { data: about, refetch } = useAbout();
  const [accepted, setAccepted] = useState(false);
  const [asked, setAsked] = useState(false);
  const mustAccept = Boolean(about?.terms_url);

  const submit = handleSubmit(async (values) => {
    setAsked(true);
    if (mustAccept && !accepted) return;
    await onSubmit(values, mustAccept && accepted);
    if (!mustAccept) void refetch(); // The terms may be newer than this screen.
  });

  return (
    <View>
      <View style={styles.nameRow}>
        <FormField
          control={control}
          name="first_name"
          label={t('First name')}
          autoCapitalize="words"
          autoComplete="given-name"
          containerStyle={styles.nameField}
        />
        <FormField
          control={control}
          name="last_name"
          label={t('Last name')}
          autoCapitalize="words"
          autoComplete="family-name"
          containerStyle={styles.nameField}
        />
      </View>
      <FormField
        control={control}
        name="email"
        label={t('Email')}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <FormField
        control={control}
        name="phone"
        label={t('Phone (optional)')}
        placeholder="0911 23 45 67"
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
      />
      <FormField
        control={control}
        name="password"
        label={t('Password')}
        hint={t('At least 8 characters')}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Controller
        control={control}
        name="role"
        render={({ field: { onChange, value } }) => (
          <View style={styles.roleGroup}>
            <Text style={styles.roleLabel}>{t('I am joining as')}</Text>
            <View style={styles.roleRow}>
              {roleOptions.map((option) => {
                const isSelected = value === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    aria-checked={isSelected}
                    onPress={() => onChange(option.value)}
                    style={[styles.roleCard, isSelected && styles.roleCardSelected]}
                  >
                    <Text style={[styles.roleTitle, isSelected && styles.roleTitleSelected]}>
                      {t(option.label)}
                    </Text>
                    <Text style={styles.roleDescription}>{t(option.description)}</Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.role ? (
              <Text style={styles.roleError}>{errors.role.message}</Text>
            ) : null}
          </View>
        )}
      />
      {about && mustAccept ? (
        <AcceptTerms
          about={about}
          accepted={accepted}
          error={asked && !accepted ? t('Accept them to create an account.') : null}
          onChange={setAccepted}
        />
      ) : null}
      <FormError message={error} />
      <Button
        title={t('Create account')}
        onPress={() => void submit()}
        loading={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  nameRow: {
    flexDirection: 'row',
    gap: spacing.md - 4,
  },
  nameField: {
    flex: 1,
  },
  roleGroup: {
    marginBottom: spacing.md,
  },
  roleLabel: {
    fontSize: fontSize.sm,
    fontFamily: fontFamily.medium,
    color: colors.text,
    marginBottom: spacing.sm + 2,
  },
  roleRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  roleCard: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  roleCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  roleTitle: {
    fontSize: fontSize.sm,
    fontFamily: fontFamily.bold,
    color: colors.text,
  },
  roleTitleSelected: {
    color: colors.primaryDark,
  },
  roleDescription: {
    marginTop: 2,
    fontSize: fontSize.sm - 1,
    color: colors.textMuted,
  },
  roleError: {
    marginTop: spacing.xs,
    fontSize: fontSize.sm,
    color: colors.error,
  },
});
