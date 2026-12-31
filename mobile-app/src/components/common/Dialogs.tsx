import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { t } from '../../i18n';
import { Button } from './Button';

interface Question {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
}

interface DialogState {
  question: (Question & { answer: (confirmed: boolean) => void }) | null;
  toast: { message: string; isError: boolean } | null;
}

const useDialogs = create<DialogState>(() => ({ question: null, toast: null }));

/** Asks before an action. Unlike `Alert.alert`, this also works on the web. */
export function confirm(question: Question): Promise<boolean> {
  return new Promise((resolve) => {
    useDialogs.getState().question?.answer(false);
    useDialogs.setState({
      question: {
        ...question,
        answer: (confirmed) => {
          useDialogs.setState({ question: null });
          resolve(confirmed);
        },
      },
    });
  });
}

/** A short message above the tab bar. Inside a sheet, show errors in the sheet. */
export const showMessage = (message: string) =>
  useDialogs.setState({ toast: { message, isError: false } });
export const showError = (message: string) =>
  useDialogs.setState({ toast: { message, isError: true } });

/** Rendered once, at the root of the app. */
export function Dialogs() {
  const { question, toast } = useDialogs();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => useDialogs.setState({ toast: null }), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <>
      {toast ? (
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          onPress={() => useDialogs.setState({ toast: null })}
          style={[
            styles.toast,
            { bottom: insets.bottom + 72 },
            toast.isError && styles.toastError,
          ]}
        >
          <Text style={styles.toastText}>{toast.message}</Text>
        </Pressable>
      ) : null}
      {question ? (
        <Modal transparent animationType="fade" onRequestClose={() => question.answer(false)}>
          <View style={styles.backdrop}>
            <View style={styles.dialog} accessibilityRole="alert">
              <Text style={styles.title}>{question.title}</Text>
              <Text style={styles.message}>{question.message}</Text>
              <View style={styles.actions}>
                <Button
                  title={t('Cancel')}
                  variant="ghost"
                  fullWidth={false}
                  onPress={() => question.answer(false)}
                />
                <Button
                  title={question.confirmLabel}
                  variant={question.destructive ? 'danger' : 'primary'}
                  fullWidth={false}
                  onPress={() => question.answer(true)}
                />
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: 440,
    marginHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.text,
  },
  toastError: { backgroundColor: colors.error },
  toastText: { color: colors.white, fontSize: fontSize.sm + 1, fontFamily: fontFamily.medium },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.backdrop,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  title: { fontSize: fontSize.lg, fontFamily: fontFamily.bold, color: colors.text },
  message: { fontSize: fontSize.md, lineHeight: 22, color: colors.textMuted },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
