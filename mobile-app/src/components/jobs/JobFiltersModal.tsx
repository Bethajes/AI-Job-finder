import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  EDUCATION_LEVELS,
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  Option,
  WORK_ARRANGEMENTS,
} from '../../constants/labels';
import { colors, fontFamily, fontSize, spacing } from '../../constants/theme';
import { useReference } from '../../hooks/useProfile';
import { JobFilters } from '../../types';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Chip, Chips, FormError } from '../common/Layout';
import { Select } from '../common/Select';
import { Sheet } from '../common/Sheet';

const SORTS: Option[] = [
  { value: 'posted_date', label: 'Newest' },
  { value: 'relevance', label: 'Best match' },
  { value: 'salary_max', label: 'Highest salary' },
];
const PUBLISHED: Option[] = [
  { value: '1', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
];

type ListFilter =
  | 'employment_type'
  | 'work_arrangement'
  | 'experience_level'
  | 'education_level';

interface JobFiltersModalProps {
  visible: boolean;
  filters: JobFilters;
  onClose: () => void;
  onApply: (filters: JobFilters) => void;
}

/** Leaves out everything that is not set, so that filters can be counted. */
export function cleanFilters(filters: JobFilters): JobFilters {
  return Object.fromEntries(
    Object.entries(filters).filter(([, value]) =>
      Array.isArray(value) ? value.length > 0 : value !== undefined && value !== '',
    ),
  );
}

export function JobFiltersModal({ visible, ...props }: JobFiltersModalProps) {
  return visible ? <FilterSheet {...props} /> : null;
}

function FilterSheet({ filters, onClose, onApply }: Omit<JobFiltersModalProps, 'visible'>) {
  const [draft, setDraft] = useState(filters);
  const [salaryMin, setSalaryMin] = useState(String(filters.salary_min ?? ''));
  const [salaryMax, setSalaryMax] = useState(String(filters.salary_max ?? ''));
  const [error, setError] = useState<string | null>(null);
  const { places, industries } = useReference();

  const set = (changes: Partial<JobFilters>) => setDraft((old) => ({ ...old, ...changes }));

  const choices = (label: string, name: ListFilter, options: Option[]) => {
    const chosen = draft[name] ?? [];
    return (
      <Group label={label}>
        {options.map(({ value, label: text }) => (
          <Chip
            key={value}
            label={text}
            selected={chosen.includes(value)}
            onPress={() =>
              set({
                [name]: chosen.includes(value)
                  ? chosen.filter((item) => item !== value)
                  : [...chosen, value],
              })
            }
          />
        ))}
      </Group>
    );
  };

  const apply = () => {
    const salary_min = parseAmount(salaryMin);
    const salary_max = parseAmount(salaryMax);
    if (Number.isNaN(salary_min) || Number.isNaN(salary_max)) {
      setError('Enter salaries as numbers, for example 15000.');
      return;
    }
    if (salary_min && salary_max && salary_min > salary_max) {
      setError('The lowest salary is above the highest.');
      return;
    }
    onApply(cleanFilters({ ...draft, salary_min, salary_max }));
    onClose();
  };

  return (
    <Sheet
      visible
      title="Filters"
      onClose={onClose}
      footer={
        <>
          <Button
            title="Clear all"
            variant="ghost"
            fullWidth={false}
            onPress={() => {
              setDraft({});
              setSalaryMin('');
              setSalaryMax('');
              setError(null);
            }}
          />
          <Button title="Show jobs" onPress={apply} style={styles.apply} />
        </>
      }
    >
      <Group label="Sort by">
        {SORTS.map(({ value, label }) => (
          <Chip
            key={value}
            label={label}
            selected={draft.sort_by === value}
            onPress={() =>
              set({
                sort_by: draft.sort_by === value ? undefined : (value as JobFilters['sort_by']),
              })
            }
          />
        ))}
      </Group>
      <Select
        label="Place"
        placeholder="Anywhere in Ethiopia"
        value={draft.location}
        options={places}
        allowOther
        onChange={(value) => set({ location: value ?? undefined })}
      />
      {choices('Where you work', 'work_arrangement', WORK_ARRANGEMENTS)}
      {choices('Employment type', 'employment_type', EMPLOYMENT_TYPES)}
      {choices('Experience', 'experience_level', EXPERIENCE_LEVELS)}
      {choices('Education asked for', 'education_level', EDUCATION_LEVELS)}
      <View style={styles.row}>
        <Input
          label="Salary from (ETB)"
          keyboardType="number-pad"
          value={salaryMin}
          onChangeText={setSalaryMin}
          containerStyle={styles.half}
        />
        <Input
          label="Salary to (ETB)"
          keyboardType="number-pad"
          value={salaryMax}
          onChangeText={setSalaryMax}
          containerStyle={styles.half}
        />
      </View>
      <Select
        label="Industry"
        placeholder="Any industry"
        value={draft.industry}
        options={industries}
        allowOther
        onChange={(value) => set({ industry: value ?? undefined })}
      />
      <Input
        label="Company"
        value={draft.company ?? ''}
        onChangeText={(company) => set({ company })}
      />
      <Group label="Published">
        {PUBLISHED.map(({ value, label }) => (
          <Chip
            key={value}
            label={label}
            selected={draft.days_ago === Number(value)}
            onPress={() =>
              set({ days_ago: draft.days_ago === Number(value) ? undefined : Number(value) })
            }
          />
        ))}
      </Group>
      <FormError message={error} />
    </Sheet>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <Chips>{children}</Chips>
    </View>
  );
}

function parseAmount(text: string): number | undefined {
  const digits = text.replace(/[\s,]/g, '');
  if (!digits) return undefined;
  return /^\d{1,12}$/.test(digits) ? Number(digits) : NaN;
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.md, gap: spacing.sm },
  label: { fontSize: fontSize.sm, fontFamily: fontFamily.medium, color: colors.text },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  apply: { flex: 1 },
});
