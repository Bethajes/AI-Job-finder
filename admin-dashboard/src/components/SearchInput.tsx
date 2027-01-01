'use client';

import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';

/** Reports the text once typing pauses. */
export function SearchInput({
  label,
  onSearch,
}: {
  label: string;
  onSearch: (text: string) => void;
}) {
  const [text, setText] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={label}
      className="w-full sm:w-56"
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onSearch(next.trim()), 350);
      }}
    />
  );
}
