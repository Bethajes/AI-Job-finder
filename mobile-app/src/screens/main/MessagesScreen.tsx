import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  ErrorCard,
  FormError,
  IconButton,
  Input,
  Loading,
  Screen,
  StateCard,
  confirm,
} from '../../components/common';
import { ReportSheet } from '../../components/ReportSheet';
import { MESSAGE_REPORT_REASONS } from '../../constants/labels';
import { listStyles } from '../../constants/styles';
import { colors, fontFamily, fontSize, radius, spacing } from '../../constants/theme';
import { useApplication } from '../../hooks/useApplications';
import {
  useBlockMessages,
  useMarkMessagesRead,
  useMessages,
  useReportMessage,
  useSendMessage,
} from '../../hooks/useMessages';
import { t } from '../../i18n';
import { RootStackParamList } from '../../navigation/types';
import { ChatMessage } from '../../types';
import { extractErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Messages'>;

export function MessagesScreen({ route }: Props) {
  const { applicationId, draft } = route.params;
  const { data: application } = useApplication(applicationId);
  const query = useMessages(applicationId);
  const block = useBlockMessages(applicationId);
  const report = useReportMessage(applicationId);
  const [reported, setReported] = useState<string | null>(null);

  // A new message can move an older one to the next page between two requests.
  const messages = [
    ...new Map(
      query.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item]),
    ).values(),
  ];
  const company = application?.job.company_name ?? t('Employer');
  const canWrite = query.data?.pages[0].can_write;
  const isBlocked = query.data?.pages[0].is_blocked;

  const askToBlock = async () => {
    const confirmed = await confirm({
      title: t('Block {company}?', { company }),
      message: t(
        'You and this company cannot write to each other any more. It is not told that you blocked it. You still hear about your applications.',
      ),
      confirmLabel: t('Block'),
      destructive: true,
    });
    if (confirmed) block.mutate(true);
  };
  useMarkMessagesRead(
    applicationId,
    messages.some((item) => !item.from_applicant && !item.read_at),
  );

  return (
    <Screen
      title={application?.job.company_name ?? t('Messages')}
      scroll={false}
      action={
        canWrite ? (
          <IconButton
            icon="ban-outline"
            label={t('Block messages')}
            onPress={() => void askToBlock()}
          />
        ) : undefined
      }
      footer={
        isBlocked ? (
          <View style={styles.composer}>
            <Text style={styles.closed}>{t('You blocked this company.')}</Text>
            <Button
              title={t('Unblock')}
              variant="outline"
              loading={block.isPending}
              onPress={() => block.mutate(false)}
            />
          </View>
        ) : canWrite ? (
          <Composer applicationId={applicationId} draft={draft} />
        ) : canWrite === false ? (
          <Text style={styles.closed}>{t('This conversation is closed.')}</Text>
        ) : undefined
      }
    >
      {messages.length ? (
        <FlatList
          inverted
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={listStyles.content}
          keyboardShouldPersistTaps="handled"
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
          }}
          renderItem={({ item }) => (
            <Bubble message={item} company={company} onReport={() => setReported(item.id)} />
          )}
        />
      ) : (
        <View style={listStyles.content}>
          {query.isLoading ? (
            <Loading />
          ) : query.isError ? (
            <ErrorCard
              message={extractErrorMessage(query.error)}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <StateCard
              icon="chatbubbles-outline"
              title={t('No messages yet')}
              message={t('Only you and the people who hire for this job can read what you write here.')}
            />
          )}
        </View>
      )}
      {reported ? (
        <ReportSheet
          title={t('Report this message')}
          note={t('Our team sees only this message. The employer is not told that you reported it.')}
          thanks={t('Thank you. Our team will look at this message.')}
          reasons={MESSAGE_REPORT_REASONS}
          onSend={(reason, details) => report(reported, reason, details)}
          onClose={() => setReported(null)}
        />
      ) : null}
    </Screen>
  );
}

function Bubble({
  message,
  company,
  onReport,
}: {
  message: ChatMessage;
  company: string;
  onReport: () => void;
}) {
  const mine = message.from_applicant;
  return (
    <View style={[styles.message, mine ? styles.right : styles.left]}>
      {mine ? null : <Text style={styles.meta}>{message.sender_name ?? company}</Text>}
      <View style={[styles.bubble, mine && styles.mine]}>
        {message.is_removed ? (
          <Text style={[styles.text, styles.removed, mine && styles.mineText]}>
            {t('Removed by JobFinder')}
          </Text>
        ) : (
          <Text selectable style={[styles.text, mine && styles.mineText]}>
            {message.body}
          </Text>
        )}
      </View>
      <View style={styles.row}>
        <Text style={styles.meta}>
          {formatDateTime(message.created_at)}
          {mine && message.read_at ? ` · ${t('Seen')}` : ''}
        </Text>
        {mine || message.is_removed ? null : message.is_reported ? (
          <Text style={styles.meta}>{t('Reported')}</Text>
        ) : (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={onReport}>
            <Text style={styles.link}>{t('Report')}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Composer({ applicationId, draft = '' }: { applicationId: string; draft?: string }) {
  const [text, setText] = useState(draft);
  const send = useSendMessage(applicationId);
  const body = text.trim();

  return (
    <View style={styles.composer}>
      <Text style={styles.meta}>{t('Never pay money to get a job.')}</Text>
      <FormError message={send.error ? extractErrorMessage(send.error) : null} />
      <View style={styles.row}>
        <Input
          accessibilityLabel={t('Your message')}
          placeholder={t('Your message')}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={2000}
          style={styles.input}
          containerStyle={styles.field}
        />
        <Button
          title={t('Send')}
          fullWidth={false}
          loading={send.isPending}
          disabled={!body}
          onPress={() => send.mutate(body, { onSuccess: () => setText('') })}
          style={styles.send}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { maxWidth: '85%', gap: spacing.xs },
  left: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  right: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubble: {
    maxWidth: '100%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  mine: { borderColor: colors.primary, backgroundColor: colors.primary },
  text: { fontSize: fontSize.md, lineHeight: 22, color: colors.text },
  mineText: { color: colors.white },
  removed: { fontStyle: 'italic' },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  meta: { fontSize: fontSize.sm - 1, color: colors.textMuted },
  link: { fontSize: fontSize.sm - 1, fontFamily: fontFamily.medium, color: colors.primary },
  closed: { textAlign: 'center', fontSize: fontSize.sm, color: colors.textMuted },
  composer: { gap: spacing.sm },
  field: { flex: 1, marginBottom: 0 },
  input: { minHeight: 0, maxHeight: 120 },
  send: { alignSelf: 'flex-end', paddingHorizontal: spacing.md },
});
