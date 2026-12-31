import { zodResolver } from '@hookform/resolvers/zod';
import React from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { LoginFormValues, loginSchema } from '../../utils/validators';
import { Button, FormError, FormField } from '../common';
import { t } from '../../i18n';

interface LoginFormProps {
  onSubmit: (values: LoginFormValues) => Promise<void>;
  loading?: boolean;
  error?: string | null;
}

export function LoginForm({ onSubmit, loading = false, error }: LoginFormProps) {
  const { control, handleSubmit } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });
  const submit = () => void handleSubmit(onSubmit)();

  return (
    <View>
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
        name="password"
        label={t('Password')}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        onSubmitEditing={submit}
      />
      <FormError message={error} />
      <Button title={t('Sign in')} onPress={submit} loading={loading} />
    </View>
  );
}
