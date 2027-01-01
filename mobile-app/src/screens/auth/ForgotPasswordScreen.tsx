import { zodResolver } from '@hookform/resolvers/zod';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, Text } from 'react-native';

import { authApi } from '../../api';
import { Button, FormError, FormField, Screen } from '../../components/common';
import { colors, fontSize } from '../../constants/theme';
import { t, translate } from '../../i18n';
import { extractErrorMessage } from '../../utils/errors';
import { forgotPasswordSchema } from '../../utils/validators';

export function ForgotPasswordScreen() {
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const submit = handleSubmit(async ({ email }) => {
    setError(null);
    try {
      setSent(translate((await authApi.forgotPassword(email)).message));
    } catch (failure) {
      setError(extractErrorMessage(failure));
    }
  });

  return (
    <Screen title={t('Forgot password')}>
      {sent ? (
        <Text style={styles.text}>{sent}</Text>
      ) : (
        <>
          <Text style={styles.text}>
            {t('Enter your email address. We will send you a link to choose a new password.')}
          </Text>
          <FormField
            control={control}
            name="email"
            label={t('Email')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <FormError message={error} />
          <Button
            title={t('Send the link')}
            onPress={() => void submit()}
            loading={formState.isSubmitting}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: fontSize.md, lineHeight: 22, color: colors.text },
});
