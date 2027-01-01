'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { t } from '@/i18n';

// The select component does not accept an empty value for an option.
const EMPTY = '__empty__';

type ChoiceSelectProps = Omit<React.ComponentProps<typeof SelectTrigger>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  /** Adds a first option with this text for "no choice", which is an empty string. */
  emptyLabel?: string;
};

export function ChoiceSelect({
  value,
  onChange,
  options,
  emptyLabel,
  className = 'w-full',
  ...props
}: ChoiceSelectProps) {
  return (
    <Select
      value={value || (emptyLabel ? EMPTY : undefined)}
      onValueChange={(next) => onChange(next === EMPTY ? '' : next)}
    >
      <SelectTrigger className={className} {...props}>
        <SelectValue placeholder={t('Choose')} />
      </SelectTrigger>
      <SelectContent>
        {emptyLabel && <SelectItem value={EMPTY}>{emptyLabel}</SelectItem>}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
