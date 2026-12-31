import React from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { Button, Screen, showError } from '../../components/common';
import { EMPLOYER_APP_URL } from '../../config';
import { colors, fontSize } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';

/** This app is for job seekers. Employers have a dashboard on the web. */
export function EmployerScreen() {
  const { user, logout } = useAuth();
  return (
    <Screen title={`Hello, ${user?.first_name ?? ''}`} back={false}>
      <Text style={styles.text}>
        Post jobs and review applicants in the employer dashboard. Sign in there with the same
        email address and password.
      </Text>
      <Button
        title="Open the employer dashboard"
        onPress={() =>
          void Linking.openURL(EMPLOYER_APP_URL).catch(() =>
            showError(`Open ${EMPLOYER_APP_URL} in your browser.`),
          )
        }
      />
      <Button title="Sign out" variant="ghost" onPress={() => void logout()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: fontSize.md, lineHeight: 23, color: colors.text },
});
