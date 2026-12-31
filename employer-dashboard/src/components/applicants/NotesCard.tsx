'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useUpdateNotes } from '@/hooks/useApplications';
import { getApiErrorMessage } from '@/lib/api';

export function NotesCard({ id, notes }: { id: string; notes: string | null }) {
  const [text, setText] = useState(notes ?? '');
  const update = useUpdateNotes(id);

  async function save() {
    try {
      await update.mutateAsync(text.trim() || null);
      toast.success('Notes saved');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save the notes'));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your notes</CardTitle>
        <CardDescription>The applicant never sees these.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea
          aria-label="Your notes"
          rows={4}
          maxLength={5000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          variant="outline"
          onClick={() => void save()}
          disabled={update.isPending || text.trim() === (notes ?? '')}
        >
          {update.isPending ? 'Saving…' : 'Save notes'}
        </Button>
      </CardContent>
    </Card>
  );
}
