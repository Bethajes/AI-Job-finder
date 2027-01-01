import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { colors, fontSize, spacing } from '../constants/theme';
import { t } from '../i18n';
import { extractErrorMessage } from '../utils/errors';
import { Button, Chip, Chips, FormError, Input, Sheet, showMessage } from './common';

interface ReportSheetProps {
  title: string;
  /** What the other side finds out. */
  note: string;
  thanks: string;
  reasons: { value: string; label: string }[];
  onSend: (reason: string, details: string) => Promise<void>;
  onClose: () => void;
}

/** Tells the administrators about a job or a message. */
export function ReportSheet({ title, note, thanks, reasons, onSend, onClose }: ReportSheetProps) {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const send = async () => {
    if (!reason) {
      setError(t('Choose what is wrong.'));
      return;
    }
    setIsSending(true);
    try {
      await onSend(reason, details.trim());
      onClose();
      showMessage(thanks);
    } catch (failure) {
      setError(extractErrorMessage(failure));
      setIsSending(false);
    }
  };

  return (
    <Sheet
      visible
      title={title}
      onClose={onClose}
      footer={
        <Button
          title={t('Send report')}
          loading={isSending}
          onPress={() => void send()}
          style={styles.send}
        />
      }
    >
      <Text style={styles.text}>{note}</Text>
      <Chips>
        {reasons.map(({ value, label }) => (
          <Chip
            key={value}
            label={label}
            selected={reason === value}
            onPress={() => setReason(value)}
          />
        ))}
      </Chips>
      <Input
        label={t('What happened?')}
        value={details}
        onChangeText={setDetails}
        multiline
        maxLength={2000}
        containerStyle={styles.details}
      />
      <FormError message={error} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  text: { marginBottom: spacing.md, fontSize: fontSize.sm + 1, color: colors.textMuted },
  details: { marginTop: spacing.md },
  send: { flex: 1 },
});
