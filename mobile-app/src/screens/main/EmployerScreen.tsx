import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button, Screen } from '../../components/common';
import { EMPLOYER_APP_URL } from '../../config';
import { colors, fontSize } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { t } from '../../i18n';
import { openPage } from '../../utils/openPage';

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
        onPress={() => openPage(EMPLOYER_APP_URL)}
      />
      <Button title={t('Sign out')} variant="ghost" onPress={() => void logout()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: fontSize.md, lineHeight: 23, color: colors.text },
});
