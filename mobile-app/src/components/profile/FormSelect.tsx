import React from 'react';
import { Control, Controller, FieldPath, FieldValues } from 'react-hook-form';

import { Option } from '../../constants/labels';
import { Select } from '../common/Select';

interface FormSelectProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  options: Option[];
}

export function FormSelect<T extends FieldValues>({
  control,
  name,
  ...props
}: FormSelectProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Select
          {...props}
          value={field.value}
          onChange={(value) => field.onChange(value ?? '')}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}
