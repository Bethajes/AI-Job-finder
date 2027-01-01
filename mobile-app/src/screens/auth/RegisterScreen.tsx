import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RegisterForm } from '../../components/auth';
import { BackButton } from '../../components/common';
import { LanguageChoice } from '../../components/LanguageChoice';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { t, Text as Phrase } from '../../i18n';
import { extractErrorMessage } from '../../utils/errors';
import { RegisterReason, RootStackParamList } from '../../navigation/types';
import { RegisterFormValues } from '../../utils/validators';

type RegisterScreenProps = NativeStackScreenProps<RootStackParamList, 'Register'>;

const REASONS: Record<RegisterReason, Phrase> = {
  apply: 'Create an account to apply. Afterwards you are back at the job.',
  save: 'Create an account to save jobs.',
  search: 'Create an account to save this search and hear about new jobs.',
  follow: 'Create an account to follow companies and hear about their new jobs.',
  report: 'Create an account to report a job.',
};

export function RegisterScreen({ navigation, route }: RegisterScreenProps) {
  const { register, isLoading } = useAuth();
  // It can come from a link, so it may be anything.
  const why = route.params?.why;
  const reason = why && Object.hasOwn(REASONS, why) ? REASONS[why] : undefined;
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    async (values: RegisterFormValues, accepts_terms: boolean) => {
      setError(null);
      try {
        await register({
          email: values.email,
          first_name: values.first_name,
          last_name: values.last_name,
          phone: values.phone || undefined,
          password: values.password,
          role: values.role,
          accepts_terms,
        });
      } catch (failure) {
        setError(extractErrorMessage(failure, t('Could not create your account.')));
      }
    },
    [register],
  );

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={styles.back}>
            <BackButton />
          </View>
          <View style={styles.header}>
            <Image
              source={require('../../../assets/images/icon.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.title}>{t('Create your account')}</Text>
            <Text style={styles.subtitle}>
              {t(reason ?? 'Free for job seekers and employers')}
            </Text>
          </View>
          <View style={styles.language}>
            <LanguageChoice />
          </View>
          <RegisterForm onSubmit={handleSubmit} loading={isLoading} error={error} />
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => navigation.navigate('Login', undefined, { pop: true })}
            style={styles.linkButton}
          >
            <Text style={styles.linkText}>
              {t('Already have an account?')}{' '}
              <Text style={styles.linkHighlight}>{t('Sign in')}</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  language: { alignItems: 'center', marginBottom: spacing.md },
  safe: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  back: {
    alignSelf: 'flex-start',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  logo: {
    width: 60,
    height: 60,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.xl,
    fontFamily: fontFamily.bold,
    color: colors.text,
  },
  subtitle: {
    marginTop: spacing.xs + 2,
    fontSize: fontSize.sm + 1,
    fontFamily: fontFamily.regular,
    color: colors.textMuted,
    textAlign: 'center',
  },
  linkButton: {
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingVertical: spacing.sm,
  },
  linkText: {
    fontSize: fontSize.sm + 1,
    fontFamily: fontFamily.regular,
    color: colors.textMuted,
  },
  linkHighlight: {
    fontFamily: fontFamily.bold,
    color: colors.primary,
  },
});
