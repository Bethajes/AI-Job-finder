export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export const API_TIMEOUT_MS = Number(
  process.env.EXPO_PUBLIC_API_TIMEOUT_MS ?? 20000,
);

/** Sending a CV over a slow mobile connection takes a while. */
export const UPLOAD_TIMEOUT_MS = 120_000;

export const EMPLOYER_APP_URL =
  process.env.EXPO_PUBLIC_EMPLOYER_APP_URL ?? 'http://localhost:3000';

export const STORAGE_KEYS = {
  accessToken: 'accessToken',
  refreshToken: 'refreshToken',
  user: 'user',
} as const;

/** Images kept by the API itself have an address without a host. */
export function imageUrl(address: string): string {
  if (!address.startsWith('/')) return address;
  return (API_BASE_URL.match(/^https?:\/\/[^/]+/)?.[0] ?? '') + address;
}
