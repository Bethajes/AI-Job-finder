'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button } from '@/components/ui/button';
import api, { getApiErrorMessage } from '@/lib/api';

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}

/** Asks for a click, so that mail scanners that open links do not verify. */
function VerifyEmail() {
  const token = useSearchParams().get('token');
  const [state, setState] = useState<'idle' | 'working' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function verify() {
    setState('working');
    setError(null);
    try {
      await api.post('/auth/verify-email', { token });
      setState('done');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not verify the address. Please try again.'));
      setState('idle');
    }
  }

  const footer = (
    <Link href="/login" className="font-medium text-primary hover:underline">
      Employer sign in
    </Link>
  );

  if (state === 'done') {
    return (
      <AuthCard
        title="Email verified"
        description="Your address is confirmed. Continue here, or in the JobFinder app if you are looking for work."
        footer={footer}
      />
    );
  }

  return (
    <AuthCard
      title="Verify your email"
      description={
        token
          ? 'Confirm that this address belongs to you.'
          : 'This link is incomplete. Open the link from your email again.'
      }
      footer={footer}
    >
      {token && (
        <div className="space-y-3">
          <Button size="lg" className="w-full" onClick={verify} disabled={state === 'working'}>
            {state === 'working' ? 'Verifying…' : 'Verify my email'}
          </Button>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </AuthCard>
  );
}
