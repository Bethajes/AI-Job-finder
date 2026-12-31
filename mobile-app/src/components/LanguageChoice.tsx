import React from 'react';

import { LANGUAGES, setLanguage, useLanguage } from '../i18n';
import { Chip, Chips } from './common/Layout';

export function LanguageChoice() {
  const { language } = useLanguage();
  return (
    <Chips>
      {LANGUAGES.map(({ value, label }) => (
        <Chip
          key={value}
          label={label}
          selected={language === value}
          onPress={() => setLanguage(value)}
        />
      ))}
    </Chips>
  );
}
