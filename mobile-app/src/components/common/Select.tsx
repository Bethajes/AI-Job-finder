import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Option } from '../../constants/labels';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { t } from '../../i18n';
import { Input } from './Input';
import { Sheet } from './Sheet';

const SEARCH_FROM = 10;

interface SelectProps {
  label: string;
  value: string | null | undefined;
  options: Option[];
  onChange: (value: string | null) => void;
  placeholder?: string;
  error?: string;
  /** Also accept what the person types, for lists that are only suggestions. */
  allowOther?: boolean;
}

export function Select({
  label,
  value,
  options,
  onChange,
  placeholder = t('Choose'),
  error,
  allowOther = false,
}: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const typed = search.trim();
  const shown = options.filter((option) =>
    option.label.toLowerCase().includes(typed.toLowerCase()),
  );
  const isListed = options.some((option) => option.label.toLowerCase() === typed.toLowerCase());
  const current = options.find((option) => option.value === value)?.label ?? value;

  const choose = (next: string | null) => {
    onChange(next);
    setIsOpen(false);
    setSearch('');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current || placeholder}`}
        onPress={() => setIsOpen(true)}
        style={[styles.field, error ? styles.fieldError : null]}
      >
        <Text style={[styles.value, !current && styles.placeholder]} numberOfLines={1}>
          {current || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Sheet visible={isOpen} title={label} onClose={() => setIsOpen(false)}>
        {allowOther || options.length >= SEARCH_FROM ? (
          <Input
            placeholder={allowOther ? t('Search or type your own') : t('Search')}
            accessibilityLabel={t('Search {value}', { value: label.toLowerCase() })}
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
          />
        ) : null}
        {allowOther && typed && !isListed ? (
          <OptionRow label={t('Use “{typed}”', { typed })} onPress={() => choose(typed)} />
        ) : null}
        {value && !typed ? <OptionRow label={t('Clear')} muted onPress={() => choose(null)} /> : null}
        {shown.map((option) => (
          <OptionRow
            key={option.value}
            label={option.label}
            selected={option.value === value}
            onPress={() => choose(option.value)}
          />
        ))}
        {shown.length === 0 && !allowOther ? (
          <Text style={styles.none}>{t('Nothing matches.')}</Text>
        ) : null}
      </Sheet>
    </View>
  );
}

function OptionRow({
  label,
  selected = false,
  muted = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  muted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.option}
    >
      <Text
        style={[
          styles.optionText,
          muted && styles.placeholder,
          selected && styles.optionSelected,
        ]}
      >
        {label}
      </Text>
      {selected ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: {
    marginBottom: spacing.xs + 2,
    fontSize: fontSize.sm,
    fontFamily: fontFamily.medium,
    color: colors.text,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  fieldError: { borderColor: colors.error },
  value: { flex: 1, fontSize: fontSize.md, fontFamily: fontFamily.regular, color: colors.text },
  placeholder: { color: colors.textMuted },
  error: { marginTop: spacing.xs, fontSize: fontSize.sm, color: colors.error },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  optionText: { fontSize: fontSize.md, fontFamily: fontFamily.regular, color: colors.text },
  optionSelected: { fontFamily: fontFamily.bold, color: colors.primary },
  none: { paddingVertical: spacing.md, color: colors.textMuted },
});
