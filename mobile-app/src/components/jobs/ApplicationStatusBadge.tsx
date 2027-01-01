import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { statusLabel } from '../../constants/labels';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { ApplicationStatus } from '../../types';

const NEUTRAL = { background: colors.border, text: colors.text };
const TONES: Partial<Record<ApplicationStatus, { background: string; text: string }>> = {
  viewed: { background: colors.primaryLight, text: colors.primaryDark },
  shortlisted: { background: colors.primaryLight, text: colors.primaryDark },
  interviewed: { background: colors.warningLight, text: colors.warning },
  offered: { background: colors.successLight, text: colors.success },
  hired: { background: colors.successLight, text: colors.success },
  rejected: { background: colors.errorLight, text: colors.error },
};

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const tone = TONES[status] ?? NEUTRAL;
  return (
    <View style={[styles.badge, { backgroundColor: tone.background }]}>
      <Text style={[styles.text, { color: tone.text }]}>{statusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: spacing.sm + 2,
  },
  text: { fontSize: fontSize.sm - 1, fontFamily: fontFamily.medium },
});
