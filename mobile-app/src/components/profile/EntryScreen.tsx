import React from 'react';

import { Button, FormError, Screen, confirm } from '../common';
import { t } from '../../i18n';

interface EntryScreenProps {
  title: string;
  error: string | null;
  isSaving: boolean;
  onSave: () => void;
  /** Only for an entry that exists. */
  onRemove?: () => void;
  children: React.ReactNode;
}

/** One entry of a list in the profile: a school or a job. */
export function EntryScreen({
  title,
  error,
  isSaving,
  onSave,
  onRemove,
  children,
}: EntryScreenProps) {
  const askToRemove = async (remove: () => void) => {
    const confirmed = await confirm({
      title: t('Remove this entry?'),
      message: t('It will no longer be in your profile.'),
      confirmLabel: t('Remove'),
      destructive: true,
    });
    if (confirmed) remove();
  };

  return (
    <Screen
      title={title}
      form
      footer={<Button title={t('Save')} onPress={onSave} loading={isSaving} />}
    >
      {children}
      <FormError message={error} />
      {onRemove ? (
        <Button
          title={t('Remove')}
          variant="danger"
          disabled={isSaving}
          onPress={() => void askToRemove(onRemove)}
        />
      ) : null}
    </Screen>
  );
}

/** Puts the entry at the index, or at the end; without an entry, takes it out. */
export function withEntry<T>(list: T[], index: number | undefined, entry?: T): T[] {
  if (index === undefined) return entry ? [...list, entry] : list;
  return list.flatMap((item, position) => (position !== index ? [item] : entry ? [entry] : []));
}
