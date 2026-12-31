'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ChoiceSelect } from '@/components/ChoiceSelect';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormField } from '@/components/FormField';
import { Textarea } from '@/components/ui/textarea';
import { useReportMessage } from '@/hooks/useMessages';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { MESSAGE_REPORT_REASONS } from '@/types';

export function ReportMessageDialog({
  applicationId,
  messageId,
  onClose,
}: {
  applicationId: string;
  messageId: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const report = useReportMessage(applicationId);
  const needsDetails = reason === 'other';

  async function send() {
    try {
      await report.mutateAsync({ id: messageId, reason, details: details.trim() || null });
      toast.success(t('Thank you. Our team will look at this message.'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not send the report')));
      throw error;
    }
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('Report this message')}
      description={t(
        'Our team sees only this message. The applicant is not told that you reported it.'
      )}
      confirmLabel={t('Send report')}
      confirmDisabled={!reason || (needsDetails && !details.trim())}
      onConfirm={send}
    >
      <FormField id="report-reason" label={t('What is wrong?')}>
        <ChoiceSelect
          value={reason}
          onChange={setReason}
          options={Object.entries(MESSAGE_REPORT_REASONS).map(([value, label]) => ({
            value,
            label,
          }))}
        />
      </FormField>
      <FormField id="report-details" label={t('What happened?')} optional={!needsDetails}>
        <Textarea
          rows={3}
          maxLength={2000}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}
