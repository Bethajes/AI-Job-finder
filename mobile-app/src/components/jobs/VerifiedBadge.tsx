import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '../../constants/theme';
import { t } from '../../i18n';

export function VerifiedBadge() {
  return (
    <View style={styles.badge}>
      <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
      <Text style={styles.text}>{t('Verified company')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  text: { fontSize: fontSize.sm, color: colors.primaryDark },
});
