'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormField } from '@/components/FormField';
import { Textarea } from '@/components/ui/textarea';

export interface PendingAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  /** Asks for a note, and says who reads it. */
  note?: { label: string; required?: boolean };
  run: (note: string | undefined) => Promise<unknown>;
}

/** Asks before an action, and for the reason where one is needed. */
export function ActionDialog({
  action,
  onClose,
}: {
  action: PendingAction | null;
  onClose: () => void;
}) {
  if (!action) return null;
  return <OpenDialog key={action.title} action={action} onClose={onClose} />;
}

function OpenDialog({ action, onClose }: { action: PendingAction; onClose: () => void }) {
  const [note, setNote] = useState('');
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={action.title}
      description={action.description}
      confirmLabel={action.confirmLabel}
      destructive={action.destructive}
      confirmDisabled={action.note?.required && !note.trim()}
      onConfirm={() => action.run(note.trim() || undefined)}
    >
      {action.note && (
        <FormField id="action-note" label={action.note.label} optional={!action.note.required}>
          <Textarea
            rows={4}
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </FormField>
      )}
    </ConfirmDialog>
  );
}
