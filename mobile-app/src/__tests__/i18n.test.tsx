import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { LanguageChoice } from '../components/LanguageChoice';
import { EMPLOYMENT_TYPES } from '../constants/labels';
import { setLanguage, t, translate } from '../i18n';
import { am } from '../i18n/am';
import { InLanguage } from '../navigation/InLanguage';
import { extractErrorMessage } from '../utils/errors';
import { formatDate, formatInterview, formatSalaryRange } from '../utils/format';
import { loginSchema } from '../utils/validators';

const namesIn = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

afterEach(() => setLanguage('en'));

it('keeps the names to fill in, in every translation', () => {
  for (const [english, amharic] of Object.entries(am)) {
    expect([english, namesIn(amharic)]).toEqual([english, namesIn(english)]);
  }
});

it('translates screens, choices, numbers, dates and form messages', () => {
  setLanguage('am');
  expect(t('Hello, {name}', { name: 'Sara' })).toBe('ሰላም፣ Sara');
  expect(EMPLOYMENT_TYPES[0].label).toBe('ሙሉ ጊዜ');
  expect(formatSalaryRange(null, 20000, 'ETB')).toBe('እስከ ETB 20,000');
  expect(formatDate('2026-12-31T09:00:00Z')).toBe('31 ዲሴም 2026');
  const result = loginSchema.safeParse({ email: 'nobody', password: 'x' });
  expect(result.error?.issues[0].message).toBe('ትክክለኛ የኢሜይል አድራሻ ያስገቡ');
  expect(extractErrorMessage(null)).toMatch(/^የሆነ ችግር/);
});

it('translates what it knows from the API and leaves the rest', () => {
  expect(translate('Adama')).toBe('Adama');
  setLanguage('am');
  expect(translate('Adama')).toBe('አዳማ');
  expect(translate('Job not found.')).toBe('ሥራው አልተገኘም');
  expect(translate('constructor')).toBe('constructor');
});

it('changes what is on the screen', async () => {
  const Title = () => <Text>{t('Settings')}</Text>;
  await render(
    <InLanguage>
      <Title />
      <LanguageChoice />
    </InLanguage>,
  );
  await fireEvent.press(screen.getByText('አማርኛ'));
  expect(screen.getByText('ቅንብሮች')).toBeTruthy();
});

it('gives interviews on the Ethiopian clock as well in Amharic', () => {
  const morning = '2026-12-31T06:00:00Z';
  expect(formatInterview(morning)).not.toContain('(');
  setLanguage('am');
  expect(formatInterview(morning)).toContain('(በኢትዮጵያ ሰዓት አቆጣጠር ከጠዋቱ 3:00)');
  expect(formatInterview('2026-12-31T09:05:00Z')).toContain('ከቀኑ 6:05');
});
