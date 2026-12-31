'use client';

import { useId } from 'react';
import { Input } from '@/components/ui/input';

/** Free text with suggestions, using the browser's own list. */
export function SuggestInput({
  suggestions,
  ...props
}: React.ComponentProps<typeof Input> & { suggestions?: string[] }) {
  const listId = useId();
  return (
    <>
      <Input list={listId} autoComplete="off" {...props} />
      <datalist id={listId}>
        {suggestions?.map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
    </>
  );
}
