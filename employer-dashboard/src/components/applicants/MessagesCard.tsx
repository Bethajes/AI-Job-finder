'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { ReportMessageDialog } from '@/components/applicants/ReportMessageDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useBlockMessages, useMarkMessagesRead, useMessages, useSendMessage } from '@/hooks/useMessages';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/dates';
import { cn } from '@/lib/utils';
import type { ChatMessage } from '@/types';

export function MessagesCard({ applicationId, company }: { applicationId: string; company: string }) {
  const query = useMessages(applicationId);
  const [reported, setReported] = useState<string | null>(null);

  // A new message can move an older one to the next page between two requests.
  const messages = [
    ...new Map(
      query.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item])
    ).values(),
  ].reverse();
  useMarkMessagesRead(
    applicationId,
    messages.some((item) => item.from_applicant && !item.read_at)
  );

  return (
    <Card id="messages" className="scroll-mt-6">
      <CardHeader>
        <CardTitle>{t('Messages')}</CardTitle>
        <CardDescription>
          {t('The applicant and everyone in your team can read these.')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isError && !query.data ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            {query.hasNextPage && (
              <Button
                variant="ghost"
                size="sm"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {t('Show older messages')}
              </Button>
            )}
            {messages.length ? (
              <ol className="space-y-4" aria-live="polite">
                {messages.map((message) => (
                  <Message
                    key={message.id}
                    message={message}
                    company={company}
                    onReport={() => setReported(message.id)}
                  />
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">{t('No messages yet.')}</p>
            )}
            {query.data.pages[0].is_blocked ? (
              <Unblock applicationId={applicationId} />
            ) : query.data.pages[0].can_write ? (
              <>
                <Composer applicationId={applicationId} />
                <Block applicationId={applicationId} />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t('This conversation is closed.')}</p>
            )}
          </>
        )}
      </CardContent>
      {reported && (
        <ReportMessageDialog
          applicationId={applicationId}
          messageId={reported}
          onClose={() => setReported(null)}
        />
      )}
    </Card>
  );
}

function Block({ applicationId }: { applicationId: string }) {
  const [open, setOpen] = useState(false);
  const block = useBlockMessages(applicationId);

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        {t('Block messages')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('Block this person?')}
        description={t('You and this person cannot write to each other any more, in any application. They are not told that you blocked them.')}
        confirmLabel={t('Block')}
        destructive
        onConfirm={() =>
          block.mutateAsync(true).catch((error) => {
            toast.error(getApiErrorMessage(error));
            throw error;
          })
        }
      />
    </>
  );
}

function Unblock({ applicationId }: { applicationId: string }) {
  const block = useBlockMessages(applicationId);
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
      {t('Your company blocked this person.')}
      <Button
        variant="outline"
        size="sm"
        disabled={block.isPending}
        onClick={() =>
          block.mutate(false, { onError: (error) => toast.error(getApiErrorMessage(error)) })
        }
      >
        {t('Unblock')}
      </Button>
    </div>
  );
}

function Message({
  message,
  company,
  onReport,
}: {
  message: ChatMessage;
  company: string;
  onReport: () => void;
}) {
  const ours = !message.from_applicant;
  return (
    <li className={cn('flex max-w-[85%] flex-col gap-1', ours && 'ml-auto items-end')}>
      <p
        className={cn(
          'w-fit whitespace-pre-wrap rounded-lg px-3 py-2 text-sm [overflow-wrap:anywhere]',
          ours ? 'bg-primary text-primary-foreground' : 'bg-muted',
          message.is_removed && 'italic'
        )}
      >
        {message.is_removed ? t('Removed by JobFinder') : message.body}
      </p>
      <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
        <span>{message.sender_name ?? company}</span>
        <time dateTime={message.created_at}>{formatDateTime(message.created_at)}</time>
        {ours && message.read_at && <span>{t('Seen')}</span>}
        {!ours &&
          !message.is_removed &&
          (message.is_reported ? (
            <span>{t('Reported')}</span>
          ) : (
            <button type="button" className="underline hover:text-foreground" onClick={onReport}>
              {t('Report')}
            </button>
          ))}
      </p>
    </li>
  );
}

function Composer({ applicationId }: { applicationId: string }) {
  const [text, setText] = useState('');
  const send = useSendMessage(applicationId);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await send.mutateAsync(text.trim());
      setText('');
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not send the message')));
    }
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <Textarea
        aria-label={t('Your message')}
        placeholder={t('Your message')}
        rows={3}
        maxLength={2000}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit" disabled={!text.trim() || send.isPending}>
        {send.isPending ? t('Sending…') : t('Send message')}
      </Button>
    </form>
  );
}
