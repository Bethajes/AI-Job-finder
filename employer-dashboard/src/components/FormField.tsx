import { cloneElement, isValidElement } from 'react';
import { Label } from '@/components/ui/label';
import { t } from '@/i18n';

interface FormFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  children: React.ReactElement<Record<string, unknown>>;
}

/** Label, control and message, tied together for assistive technology. */
export function FormField({ id, label, error, hint, optional, children }: FormFieldProps) {
  const messageId = error || hint ? `${id}-message` : undefined;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {optional && <span className="text-muted-foreground"> {t('(optional)')}</span>}
      </Label>
      {isValidElement(children) &&
        cloneElement(children, {
          id,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': messageId,
        })}
      {(error || hint) && (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
