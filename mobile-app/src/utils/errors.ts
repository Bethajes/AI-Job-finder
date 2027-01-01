import { AxiosError } from 'axios';
import { t, translate } from '../i18n';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export function isSessionInvalidError(error: unknown): boolean {
  return error instanceof AxiosError && error.response?.status === 401;
}

export function extractErrorMessage(
  error: unknown,
  fallback = t('Something went wrong. Please try again.'),
): string {
  if (error instanceof AxiosError) {
    const data: unknown = error.response?.data;
    if (isRecord(data)) {
      const detail = data.detail;
      if (typeof detail === 'string') return translate(detail);
      if (Array.isArray(detail)) {
        const first = detail.find(isRecord);
        if (first && typeof first.msg === 'string') {
          return translate(first.msg.replace(/^Value error, /, ''));
        }
      }
    }
    if (error.code === 'ECONNABORTED') {
      return t('The request timed out. Please check your connection.');
    }
    if (!error.response) {
      return t('Cannot reach the server. Please check your connection.');
    }
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
