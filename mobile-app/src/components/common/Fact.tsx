import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '../../constants/theme';

/** One line of details. Nothing when there is no value. */
export function Fact({
  label,
  value,
  onPress,
}: {
  label: string;
  value?: string | null;
  onPress?: () => void;
}) {
  return value ? (
    <View style={styles.fact}>
      <Text style={styles.label}>{label}</Text>
      <Text
        style={[styles.value, onPress && styles.link]}
        accessibilityRole={onPress ? 'link' : undefined}
        onPress={onPress}
      >
        {value}
      </Text>
    </View>
  ) : null;
}

const styles = StyleSheet.create({
  fact: { flexDirection: 'row', gap: spacing.md },
  label: { width: 110, fontSize: fontSize.sm + 1, color: colors.textMuted },
  value: { flex: 1, fontSize: fontSize.sm + 1, color: colors.text },
  link: { color: colors.primary },
});
