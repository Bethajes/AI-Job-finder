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

import { LoginForm } from '../../components/auth';
import { BackButton } from '../../components/common';
import { LanguageChoice } from '../../components/LanguageChoice';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { t } from '../../i18n';
import { extractErrorMessage } from '../../utils/errors';
import { RootStackParamList } from '../../navigation/types';
import { LoginFormValues } from '../../utils/validators';

type LoginScreenProps = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen({ navigation }: LoginScreenProps) {
  const { login, isLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = useCallback(
    async (values: LoginFormValues) => {
      setError(null);
      try {
        await login({ email: values.email, password: values.password });
      } catch (failure) {
        setError(extractErrorMessage(failure, t('Could not sign in.')));
      }
    },
    [login],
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
            <Text style={styles.title}>{t('Welcome back')}</Text>
            <Text style={styles.subtitle}>
              {t('Sign in to JobFinder')}
            </Text>
          </View>
          <View style={styles.language}>
            <LanguageChoice />
          </View>
          <LoginForm onSubmit={handleSubmit} loading={isLoading} error={error} />
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => navigation.navigate('ForgotPassword')}
            style={styles.linkButton}
          >
            <Text style={styles.linkHighlight}>{t('Forgot your password?')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => navigation.navigate('Register', undefined, { pop: true })}
            style={styles.linkButton}
          >
            <Text style={styles.linkText}>
              {t("Don't have an account?")}{' '}
              <Text style={styles.linkHighlight}>{t('Register')}</Text>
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
  },
  back: {
    alignSelf: 'flex-start',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logo: {
    width: 72,
    height: 72,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSize.xxl - 2,
    fontFamily: fontFamily.bold,
    color: colors.text,
  },
  subtitle: {
    marginTop: spacing.xs + 2,
    fontSize: fontSize.md,
    fontFamily: fontFamily.regular,
    color: colors.textMuted,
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
