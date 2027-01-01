import React from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useConfirmInterview } from '../../hooks/useApplications';
import { t } from '../../i18n';
import { ApplicationDetail } from '../../types';
import { googleCalendarLink } from '../../utils/calendar';
import { extractErrorMessage } from '../../utils/errors';
import { formatInterview } from '../../utils/format';
import { Button, Card, Fact, SectionTitle, showError } from '../common';

/** When and where the interview is, and the applicant's answer. */
export function InterviewCard({
  application,
  onAskForAnotherTime,
}: {
  application: ApplicationDetail;
  onAskForAnotherTime: () => void;
}) {
  const { interview_date: date, interview_place: place, job } = application;
  const confirm = useConfirmInterview(application.id);
  if (!date) return null;

  const isOver = new Date(date) < new Date();
  const isLink = !!place && /^https?:\/\//i.test(place);
  const open = (address: string) =>
    void Linking.openURL(address).catch(() => showError(t('Could not open this link.')));

  return (
    <>
      <SectionTitle>{t('Your interview')}</SectionTitle>
      <Card style={styles.card}>
        <Fact label={t('Time')} value={formatInterview(date)} />
        <Fact
          label={t('Place')}
          value={place ?? t('Not known yet')}
          onPress={isLink ? () => open(place) : undefined}
        />
        {isOver ? null : (
          <>
            {application.interview_confirmed_at ? (
              <Text style={styles.confirmed}>
                {t('You confirmed that you will come. The employer knows.')}
              </Text>
            ) : (
              <Button
                title={t('I will come')}
                loading={confirm.isPending}
                onPress={() =>
                  confirm.mutate(date, {
                    onError: (failure) => showError(extractErrorMessage(failure)),
                  })
                }
              />
            )}
            <Button
              title={t('Ask for another time')}
              variant="outline"
              onPress={onAskForAnotherTime}
            />
            <Button
              title={t('Add to Google Calendar')}
              variant="ghost"
              onPress={() =>
                open(
                  googleCalendarLink({
                    title: t('Interview: {title}, {company_name}', {
                      title: job.title,
                      company_name: job.company_name,
                    }),
                    start: date,
                    place,
                  }),
                )
              }
            />
            <Text style={styles.safety}>
              {t('Be careful with anyone who asks you to pay for a job, an interview or training.')}
            </Text>
          </>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm + 2 },
  confirmed: { fontSize: fontSize.md, fontFamily: fontFamily.medium, color: colors.success },
  safety: { fontSize: fontSize.sm, color: colors.textMuted },
});
