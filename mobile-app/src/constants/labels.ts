/** What people see for the short names that the API uses. */

import { t, Text } from '../i18n';

export interface Option {
  value: string;
  label: string;
}

/** The label is read when it is shown, in the language of that moment. */
export const optionsOf = (labels: Record<string, Text>): Option[] =>
  Object.entries(labels).map(([value, text]) => ({
    value,
    get label() {
      return t(text);
    },
  }));

const EMPLOYMENT_TYPE_LABELS: Record<string, Text> = {
  'full-time': 'Full time',
  'part-time': 'Part time',
  contract: 'Contract',
  internship: 'Internship',
};
export const EMPLOYMENT_TYPES = optionsOf(EMPLOYMENT_TYPE_LABELS);

const WORK_ARRANGEMENT_LABELS: Record<string, Text> = {
  'on-site': 'On site',
  hybrid: 'Hybrid',
  remote: 'Remote',
};
export const WORK_ARRANGEMENTS = optionsOf(WORK_ARRANGEMENT_LABELS);

const EXPERIENCE_LEVEL_LABELS: Record<string, Text> = {
  entry: 'Entry level or graduate',
  mid: 'Mid level',
  senior: 'Senior',
  lead: 'Lead',
};
export const EXPERIENCE_LEVELS = optionsOf(EXPERIENCE_LEVEL_LABELS);

const EDUCATION_LEVEL_LABELS: Record<string, Text> = {
  none: 'No formal education needed',
  'high-school': 'High school',
  tvet: 'TVET certificate',
  diploma: 'Diploma',
  bachelor: "Bachelor's degree",
  master: "Master's degree",
  doctorate: 'Doctorate',
};
export const EDUCATION_LEVELS = optionsOf(EDUCATION_LEVEL_LABELS);

const LANGUAGE_LEVEL_LABELS: Record<string, Text> = {
  basic: 'Basic',
  conversational: 'Conversational',
  fluent: 'Fluent',
  native: 'Native',
};
export const LANGUAGE_LEVELS = optionsOf(LANGUAGE_LEVEL_LABELS);

const APPLICATION_STATUS_LABELS: Record<string, Text> = {
  applied: 'Sent',
  viewed: 'Under review',
  shortlisted: 'Shortlisted',
  interviewed: 'Interview',
  offered: 'Offer received',
  hired: 'Accepted',
  rejected: 'Not selected',
  withdrawn: 'Withdrawn',
};
export const APPLICATION_STATUSES = optionsOf(APPLICATION_STATUS_LABELS);

export const REPORT_REASONS = optionsOf({
  scam: 'Looks like a scam',
  'asks-for-money': 'Asks for money',
  misleading: 'Misleading',
  discrimination: 'Discrimination',
  'not-available': 'Job is not available',
  other: 'Something else',
});

export const MESSAGE_REPORT_REASONS = optionsOf({
  'asks-for-money': 'Asks for money',
  scam: 'Looks like a scam',
  harassment: 'Insults or harassment',
  discrimination: 'Discrimination',
  other: 'Something else',
});

const ALL: Record<string, Text> = {
  ...EMPLOYMENT_TYPE_LABELS,
  ...WORK_ARRANGEMENT_LABELS,
  ...EXPERIENCE_LEVEL_LABELS,
  ...EDUCATION_LEVEL_LABELS,
  ...LANGUAGE_LEVEL_LABELS,
};

/** A name that this version of the app does not know yet is shown as it is. */
export const labelOf = (value: string): string => (ALL[value] ? t(ALL[value]) : value);
export const statusLabel = (status: string): string =>
  APPLICATION_STATUS_LABELS[status] ? t(APPLICATION_STATUS_LABELS[status]) : status;
