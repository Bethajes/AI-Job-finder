'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { FormField } from '@/components/FormField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import {
  useCancelInvitation,
  useInvite,
  useLeaveCompany,
  useRemoveMember,
  useTeam,
} from '@/hooks/useTeam';
import { getApiErrorMessage } from '@/lib/api';
import { invitationSchema, type InvitationFormValues } from '@/lib/validations';
import type { CompanyProfile, TeamPerson } from '@/types';

export function TeamCard({ company }: { company: CompanyProfile }) {
  const { user } = useAuth();
  const { data: team, error, refetch } = useTeam(company.id);
  const cancel = useCancelInvitation(company.id);
  const remove = useRemoveMember(company.id);
  const leave = useLeaveCompany(company.id);
  const [leaving, setLeaving] = useState<TeamPerson | null>(null);
  const isOwner = company.owner_id === user?.id;
  const isMe = leaving?.id === user?.id;

  async function confirmLeaving() {
    if (!leaving) return;
    try {
      await (isMe ? leave : remove).mutateAsync(leaving.id);
      toast.success(isMe ? `You left ${company.name}` : 'Removed from the team');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not change the team'));
      throw error;
    }
  }

  async function cancelInvitation(id: string) {
    try {
      await cancel.mutateAsync(id);
      toast.success('Invitation cancelled');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not cancel the invitation'));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team</CardTitle>
        <CardDescription>
          Members manage jobs, applicants and the company page. Only the owner changes the team and
          asks for verification.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : !team ? (
          <Skeleton className="h-16 w-full" />
        ) : (
          <ul className="divide-y">
            {[team.owner, ...team.members].map((person) => (
              <Row
                key={person.id}
                title={`${person.first_name} ${person.last_name}`}
                detail={person.email}
              >
                {person.id === team.owner.id ? (
                  <Badge variant="secondary">Owner</Badge>
                ) : (
                  (isOwner || person.id === user?.id) && (
                    <Button variant="outline" size="sm" onClick={() => setLeaving(person)}>
                      {isOwner ? 'Remove' : 'Leave'}
                    </Button>
                  )
                )}
              </Row>
            ))}
            {team.invitations.map(({ id, email, expires_at }) => (
              <Row
                key={id}
                title={email}
                detail={`Invited, open until ${new Date(expires_at).toLocaleDateString('en-GB')}`}
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={cancel.isPending}
                  onClick={() => void cancelInvitation(id)}
                >
                  Cancel invitation
                </Button>
              </Row>
            ))}
          </ul>
        )}
        {isOwner && <InviteForm companyId={company.id} />}
      </CardContent>
      <ConfirmDialog
        open={leaving !== null}
        onOpenChange={(open) => !open && setLeaving(null)}
        title={isMe ? `Leave ${company.name}?` : `Remove ${leaving?.first_name} from the team?`}
        description={
          isMe
            ? 'You lose access to its jobs and applicants. The owner can invite you again.'
            : 'They lose access to the jobs and applicants right away. Jobs they wrote stay.'
        }
        confirmLabel={isMe ? 'Leave' : 'Remove'}
        destructive
        onConfirm={confirmLeaving}
      />
    </Card>
  );
}

function Row({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{detail}</p>
      </div>
      {children}
    </li>
  );
}

function InviteForm({ companyId }: { companyId: string }) {
  const invite = useInvite(companyId);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InvitationFormValues>({
    resolver: zodResolver(invitationSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit({ email }: InvitationFormValues) {
    try {
      await invite.mutateAsync(email);
      toast.success(`${email} is invited`);
      reset();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not send the invitation'));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField
        id="invite_email"
        label="Invite a colleague"
        error={errors.email?.message}
        hint="They sign in here with an employer account that uses this confirmed email address."
      >
        <Input type="email" placeholder="name@company.et" {...register('email')} />
      </FormField>
      <Button type="submit" variant="outline" disabled={isSubmitting}>
        {isSubmitting ? 'Sending…' : 'Send invitation'}
      </Button>
    </form>
  );
}
