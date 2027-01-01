'use client';

import { useState } from 'react';
import { FormField } from '@/components/FormField';
import { Input } from '@/components/ui/input';
import { t } from '@/i18n';

/** For a `datetime-local` field: the time on the clock of this computer. */
function toLocalInput(value: string): string {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60 * 1000).toISOString().slice(0, 16);
}

/** The time and place that someone types. `read` checks them and shows what is wrong. */
export function useInterviewForm(saved: { date?: string | null; place?: string | null } = {}) {
  const [time, setTime] = useState(saved.date ? toLocalInput(saved.date) : '');
  const [place, setPlace] = useState(saved.place ?? '');
  const [error, setError] = useState<string>();

  function read(isRequired: boolean) {
    const interview_place = place.trim() || null;
    const problem = !time
      ? isRequired || interview_place
        ? t('Choose a day and a time')
        : undefined
      : new Date(time) <= new Date()
        ? t('Choose a time in the future')
        : undefined;
    setError(problem);
    if (problem) throw new Error(problem);
    return time ? { interview_date: new Date(time).toISOString(), interview_place } : {};
  }

  return { time, setTime, place, setPlace, error, read };
}

export function InterviewFields({
  form,
  optional,
}: {
  form: ReturnType<typeof useInterviewForm>;
  optional?: boolean;
}) {
  return (
    <div className="space-y-4">
      <FormField
        id="interview_date"
        label={t('Interview time')}
        optional={optional}
        error={form.error}
        hint={optional ? t('You can also set or change it later.') : undefined}
      >
        <Input
          type="datetime-local"
          max="9999-12-31T23:59"
          value={form.time}
          onChange={(event) => form.setTime(event.target.value)}
        />
      </FormField>
      <FormField
        id="interview_place"
        label={t('Place')}
        optional
        hint={t('An address, the number that you will call, or a link to a video call.')}
      >
        <Input
          maxLength={300}
          value={form.place}
          onChange={(event) => form.setPlace(event.target.value)}
        />
      </FormField>
    </div>
  );
}
