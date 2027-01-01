import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { imageUrl } from '../../config';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { t } from '../../i18n';
import { Button } from './Button';

type IconName = keyof typeof Ionicons.glyphMap;

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({
  children,
  action,
  onAction,
}: {
  children: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {children}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${action}: ${children}`}
          hitSlop={10}
          onPress={onAction}
        >
          <Text style={styles.link}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** One line of a menu. */
export function MenuRow({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={20} color={colors.primary} />
      <View style={styles.flex}>
        <Text style={styles.menuLabel}>{label}</Text>
        {detail ? (
          <Text style={styles.muted} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function Avatar({
  name,
  uri,
  size = 44,
  square = false,
}: {
  name: string;
  uri?: string | null;
  size?: number;
  square?: boolean;
}) {
  const shape = { width: size, height: size, borderRadius: square ? radius.sm : size / 2 };
  if (uri) return <Image source={{ uri: imageUrl(uri) }} style={[styles.image, shape]} accessible={false} />;
  const letters = name
    .split(' ')
    .filter(Boolean)
    .slice(0, square ? 1 : 2)
    .map((word) => word.charAt(0))
    .join('');
  return (
    <View style={[styles.avatar, shape]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>{letters.toUpperCase()}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  onRemove,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
}) {
  const text = <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>;
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        aria-checked={Boolean(selected)}
        onPress={onPress}
        style={[styles.chip, styles.chipButton, selected && styles.chipSelected]}
      >
        {text}
      </Pressable>
    );
  }
  return (
    <View style={styles.chip}>
      {text}
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Remove {label}', { label })}
          hitSlop={10}
          onPress={onRemove}
        >
          <Ionicons name="close" size={16} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Chips({ children }: { children: React.ReactNode }) {
  return <View style={styles.chips}>{children}</View>;
}

/** Empty lists and errors: what happened, and what to do now. */
export function StateCard({
  icon,
  title,
  message,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={[styles.card, styles.state]}>
      <Ionicons name={icon} size={32} color={colors.textMuted} />
      <Text style={styles.stateTitle}>{title}</Text>
      {message ? <Text style={styles.stateMessage}>{message}</Text> : null}
      {action && onAction ? (
        <Button title={action} variant="outline" fullWidth={false} onPress={onAction} style={styles.stateAction} />
      ) : null}
    </View>
  );
}

export function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <StateCard
      icon="cloud-offline-outline"
      title={t('Could not load this')}
      message={message}
      action={t('Try again')}
      onAction={onRetry}
    />
  );
}

/** For errors in forms and sheets. */
export function FormError({ message }: { message?: string | null }) {
  return message ? (
    <Text accessibilityRole="alert" style={styles.formError}>
      {message}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: fontSize.lg, fontFamily: fontFamily.bold, color: colors.text },
  link: { fontSize: fontSize.sm + 1, fontFamily: fontFamily.medium, color: colors.primary },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: { opacity: 0.6 },
  menuLabel: { fontSize: fontSize.md, fontFamily: fontFamily.medium, color: colors.text },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
  image: { backgroundColor: colors.border },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  avatarText: { fontFamily: fontFamily.bold, color: colors.primaryDark },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
  },
  chipButton: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  chipText: { fontSize: fontSize.sm, fontFamily: fontFamily.medium, color: colors.text },
  chipTextSelected: { color: colors.white },
  state: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  stateTitle: {
    fontSize: fontSize.md,
    fontFamily: fontFamily.bold,
    color: colors.text,
    textAlign: 'center',
  },
  stateMessage: { fontSize: fontSize.sm + 1, color: colors.textMuted, textAlign: 'center' },
  stateAction: { alignSelf: 'center', marginTop: spacing.xs },
  formError: { marginVertical: spacing.sm, fontSize: fontSize.sm + 1, color: colors.error },
});
