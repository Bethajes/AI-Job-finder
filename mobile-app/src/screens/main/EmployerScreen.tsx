import React from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { Button, Screen, showError } from '../../components/common';
import { EMPLOYER_APP_URL } from '../../config';
import { colors, fontSize } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { t } from '../../i18n';

/** This app is for job seekers. Employers have a dashboard on the web. */
export function EmployerScreen() {
  const { user, logout } = useAuth();
  return (
    <Screen title={t('Hello, {name}', { name: user?.first_name ?? '' })} back={false}>
      <Text style={styles.text}>
        {t('Post jobs and review applicants in the employer dashboard. Sign in there with the same email address and password.')}
      </Text>
      <Button
        title={t('Open the employer dashboard')}
        onPress={() =>
          void Linking.openURL(EMPLOYER_APP_URL).catch(() =>
            showError(t('Open {EMPLOYER_APP_URL} in your browser.', { EMPLOYER_APP_URL })),
          )
        }
      />
      <Button title={t('Sign out')} variant="ghost" onPress={() => void logout()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: fontSize.md, lineHeight: 23, color: colors.text },
});
