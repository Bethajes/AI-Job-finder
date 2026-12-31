import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { jobsApi } from '../../api';
import { REPORT_REASONS } from '../../constants/labels';
import { colors, fontSize, spacing } from '../../constants/theme';
import { t } from '../../i18n';
import { extractErrorMessage } from '../../utils/errors';
import { Button } from '../common/Button';
import { showMessage } from '../common/Dialogs';
import { Input } from '../common/Input';
import { Chip, Chips, FormError } from '../common/Layout';
import { Sheet } from '../common/Sheet';

export function ReportJobSheet({ jobId, onClose }: { jobId: string; onClose: () => void }) {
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
      await jobsApi.report(jobId, reason, details.trim());
      onClose();
      showMessage(t('Thank you. Our team will look at this job.'));
    } catch (failure) {
      setError(extractErrorMessage(failure));
      setIsSending(false);
    }
  };

  return (
    <Sheet
      visible
      title={t('Report this job')}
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
      <Text style={styles.text}>{t('The employer does not see who sent a report.')}</Text>
      <Chips>
        {REPORT_REASONS.map(({ value, label }) => (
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
