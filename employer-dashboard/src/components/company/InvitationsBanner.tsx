'use client';

import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAnswerInvitation, useReceivedInvitations } from '@/hooks/useTeam';
import { t } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api';
import type { ReceivedInvitation } from '@/types';

/** Invitations to other companies. Takes no space when there are none. */
export function InvitationsBanner() {
  const { data: invitations } = useReceivedInvitations();
  const answer = useAnswerInvitation();

  async function send({ id, company }: ReceivedInvitation, accept: boolean) {
    try {
      await answer.mutateAsync({ id, accept });
      toast.success(accept ? t('You now work with {name}', { name: company.name }) : t('Invitation declined'));
    } catch (error) {
      toast.error(getApiErrorMessage(error, t('Could not answer the invitation')));
    }
  }

  return invitations?.map((invitation) => (
    <Card key={invitation.id}>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{t('{name} invites you to its team', { name: invitation.company.name })}</p>
          <p className="text-sm text-muted-foreground">
            {t('You would manage its jobs, applicants and company page.')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={answer.isPending}
            onClick={() => void send(invitation, false)}
          >
            {t('Decline')}
          </Button>
          <Button disabled={answer.isPending} onClick={() => void send(invitation, true)}>
            {t('Join')}
          </Button>
        </div>
      </CardContent>
    </Card>
  ));
}
