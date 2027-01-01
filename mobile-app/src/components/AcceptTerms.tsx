import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { About } from '../api';
import { colors, fontFamily, fontSize, spacing } from '../constants/theme';
import { t } from '../i18n';
import { openPage } from '../utils/openPage';

/** Opens the terms and the privacy policy. Nothing until there are any. */
export function LegalLinks({ about }: { about?: About }) {
  if (!about?.terms_url || !about.privacy_url) return null;
  const { terms_url, privacy_url } = about;
  return (
    <View style={styles.links}>
      <Link label={t('Terms of use')} address={terms_url} />
      <Link label={t('Privacy policy')} address={privacy_url} />
    </View>
  );
}

function Link({ label, address }: { label: string; address: string }) {
  return (
    <Pressable accessibilityRole="link" hitSlop={10} onPress={() => openPage(address)}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

export function AcceptTerms({
  about,
  accepted,
  error,
  onChange,
}: {
  about: About;
  accepted: boolean;
  error: string | null;
  onChange: (accepted: boolean) => void;
}) {
  const label = t('I have read and accept the terms of use and the privacy policy.');
  return (
    <View style={styles.box}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        aria-checked={accepted}
        onPress={() => onChange(!accepted)}
        style={styles.row}
      >
        <Ionicons
          name={accepted ? 'checkbox' : 'square-outline'}
          size={24}
          color={accepted ? colors.primary : colors.textMuted}
        />
        <Text style={styles.label}>{label}</Text>
      </Pressable>
      <LegalLinks about={about} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, marginBottom: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm, minHeight: 44, alignItems: 'center' },
  label: { flex: 1, fontSize: fontSize.sm, lineHeight: 20, color: colors.text },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  link: { fontSize: fontSize.sm, fontFamily: fontFamily.medium, color: colors.primary },
  error: { fontSize: fontSize.sm, color: colors.error },
});
