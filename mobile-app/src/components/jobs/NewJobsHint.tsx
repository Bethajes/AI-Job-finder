import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useNotificationPreferences } from '../../hooks/useNotifications';
import { t } from '../../i18n';
import { Button, Card } from '../common';

/** Says what the person will hear about, or that they turned it off. */
export function NewJobsHint({ text }: { text: string }) {
  const navigation = useNavigation();
  const { data } = useNotificationPreferences();
  if (!data) return null;
  if (data.new_jobs) return <Text style={styles.muted}>{text}</Text>;
  return (
    <Card style={styles.card}>
      <Text style={styles.name}>{t('News about new jobs is turned off')}</Text>
      <Button
        title={t('Settings')}
        variant="outline"
        onPress={() => navigation.navigate('Settings')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  name: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
});
