import { StyleSheet } from 'react-native';

import { spacing } from './theme';

/** Shared by every screen that is one long list. */
export const listStyles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    padding: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.sm + 4,
  },
});
