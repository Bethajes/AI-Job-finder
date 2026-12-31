'use client';

import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';

/** Reports the text once typing pauses. */
export function SearchInput({
  label,
  initial = '',
  className = 'w-full sm:w-56',
  onSearch,
}: {
  label: string;
  initial?: string;
  className?: string;
  onSearch: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={label}
      className={className}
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
