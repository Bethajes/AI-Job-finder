import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fontFamily, fontSize, spacing } from '../constants/theme';
import { t } from '../i18n';

export function SplashScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <Image
        source={require('../../assets/images/icon.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>JobFinder</Text>
      <Text style={styles.subtitle}>{t('Jobs across Ethiopia')}</Text>
      <ActivityIndicator
        style={styles.spinner}
        size="large"
        color={colors.primary}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  logo: {
    width: 96,
    height: 96,
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: fontSize.xl,
    fontFamily: fontFamily.bold,
    color: colors.primaryDark,
  },
  subtitle: {
    fontSize: fontSize.md,
    fontFamily: fontFamily.regular,
    color: colors.textMuted,
  },
  spinner: {
    marginTop: spacing.lg,
  },
});
