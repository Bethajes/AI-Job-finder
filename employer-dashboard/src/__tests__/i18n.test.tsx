import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { InLanguage, LanguageChoice } from '@/components/LanguageChoice';
import { setLanguage, t, translate } from '@/i18n';
import { am } from '@/i18n/am';
import { formatInterview } from '@/lib/dates';

const namesIn = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

afterEach(() => act(() => setLanguage('en')));

it('keeps the names to fill in, in every translation', () => {
  for (const [english, amharic] of Object.entries(am)) {
    expect([english, namesIn(amharic)]).toEqual([english, namesIn(english)]);
  }
});

it('changes what is on the screen and remembers the choice', () => {
  const Title = () => <h1>{t('Sign in')}</h1>;
  render(
    <InLanguage>
      <Title />
      <LanguageChoice />
    </InLanguage>
  );
  expect(screen.getByRole('heading').textContent).toBe('Sign in');

  fireEvent.click(screen.getByRole('button', { name: 'አማርኛ' }));

  expect(screen.getByRole('heading').textContent).toBe(am['Sign in']);
  expect(document.documentElement.lang).toBe('am');
  expect(localStorage.getItem('language')).toBe('am');
});

it('translates what it knows from the API and leaves the rest', () => {
  act(() => setLanguage('am'));
  expect(translate('Adama')).toBe('አዳማ');
  expect(translate('Company not found.')).toBe('ድርጅቱ አልተገኘም');
  expect(translate('constructor')).toBe('constructor');
});

it('gives interviews on the Ethiopian clock as well in Amharic', () => {
  const morning = '2026-12-31T06:00:00Z';
  expect(formatInterview(morning)).not.toContain('(');
  act(() => setLanguage('am'));
  expect(formatInterview(morning)).toContain('(በኢትዮጵያ ሰዓት አቆጣጠር ከጠዋቱ 3:00)');
  expect(formatInterview('2026-12-31T21:05:00Z')).toContain('ከሌሊቱ 6:05');
});
