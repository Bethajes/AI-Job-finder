'use client';

import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAnswerInvitation, useReceivedInvitations } from '@/hooks/useTeam';
import { getApiErrorMessage } from '@/lib/api';
import type { ReceivedInvitation } from '@/types';

/** Invitations to other companies. Takes no space when there are none. */
export function InvitationsBanner() {
  const { data: invitations } = useReceivedInvitations();
  const answer = useAnswerInvitation();

  async function send({ id, company }: ReceivedInvitation, accept: boolean) {
    try {
      await answer.mutateAsync({ id, accept });
      toast.success(accept ? `You now work with ${company.name}` : 'Invitation declined');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not answer the invitation'));
    }
  }

  return invitations?.map((invitation) => (
    <Card key={invitation.id}>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">{invitation.company.name} invites you to its team</p>
          <p className="text-sm text-muted-foreground">
            You would manage its jobs, applicants and company page.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={answer.isPending}
            onClick={() => void send(invitation, false)}
          >
            Decline
          </Button>
          <Button disabled={answer.isPending} onClick={() => void send(invitation, true)}>
            Join
          </Button>
        </div>
      </CardContent>
    </Card>
  ));
}
