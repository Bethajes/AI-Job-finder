import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';

interface SwitchRowProps {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

export function SwitchRow({ label, detail, value, onChange, disabled }: SwitchRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
        thumbColor={colors.white}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  text: { flex: 1 },
  label: { fontSize: fontSize.md, fontFamily: fontFamily.medium, color: colors.text },
  detail: { fontSize: fontSize.sm, color: colors.textMuted },
});
