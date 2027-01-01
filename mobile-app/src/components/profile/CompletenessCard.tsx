import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { t, Text as Phrase } from '../../i18n';
import { RootStackParamList } from '../../navigation/types';
import { ProfileCompleteness } from '../../types';
import { Button } from '../common/Button';
import { Card } from '../common/Layout';

type FormScreen = 'Personal' | 'Skills' | 'Education' | 'Experience' | 'Resumes';

/** The most useful first: employers see these before anything else. */
const STEPS: { field: string; label: Phrase; screen: FormScreen }[] = [
  { field: 'resume', label: 'Add your CV', screen: 'Resumes' },
  { field: 'title', label: 'Add your profession', screen: 'Personal' },
  { field: 'skills', label: 'Add your skills', screen: 'Skills' },
  { field: 'city', label: 'Add your city', screen: 'Personal' },
  { field: 'education', label: 'Add your education', screen: 'Education' },
  { field: 'work_experience', label: 'Add your work experience', screen: 'Experience' },
  { field: 'bio', label: 'Introduce yourself', screen: 'Personal' },
  { field: 'experience_years', label: 'Add your years of experience', screen: 'Personal' },
  { field: 'languages', label: 'Add your languages', screen: 'Skills' },
];

export function CompletenessCard({ completeness, missing_fields }: ProfileCompleteness) {
  const navigation = useNavigation<{ navigate: (screen: keyof RootStackParamList) => void }>();
  const next = STEPS.find((step) => missing_fields.includes(step.field));
  if (completeness >= 100 || !next) return null;
  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{t('Your profile is {completeness}% complete', { completeness })}</Text>
      <View
        accessibilityRole="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={completeness}
        style={styles.track}
      >
        <View style={[styles.bar, { width: `${completeness}%` }]} />
      </View>
      <Button
        title={t(next.label)}
        variant="outline"
        fullWidth={false}
        onPress={() => navigation.navigate(next.screen)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm + 4 },
  title: { fontSize: fontSize.md, fontFamily: fontFamily.bold, color: colors.text },
  track: {
    height: 8,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  bar: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
});
