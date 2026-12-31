import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, expect, it } from 'vitest';
import api, { getAccessToken, getApiErrorMessage, storeTokens } from '@/lib/api';

type Reply = { status: number; data: unknown };

/** Stands in for the server, and returns the addresses that were called. */
function serve(handler: (config: InternalAxiosRequestConfig) => Reply | 'offline') {
  const calls: string[] = [];
  const adapter = async (config: InternalAxiosRequestConfig) => {
    calls.push(config.url ?? '');
    const reply = handler(config);
    if (reply === 'offline') throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    const response = { ...reply, statusText: '', headers: {}, config };
    if (reply.status >= 400) throw new AxiosError('failed', undefined, config, null, response);
    return response;
  };
  api.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
  return calls;
}

const isRefresh = (config: InternalAxiosRequestConfig) => !!config.url?.includes('/auth/refresh');

beforeEach(() => storeTokens({ access_token: 'old', refresh_token: 'old-refresh' }));

it('renews an expired session once for several requests', async () => {
  const calls = serve((config) => {
    if (isRefresh(config)) {
      return { status: 200, data: { access_token: 'new', refresh_token: 'new-refresh' } };
    }
    const isNew = config.headers.Authorization === 'Bearer new';
    return isNew ? { status: 200, data: 'ok' } : { status: 401, data: {} };
  });
  const answers = await Promise.all([api.get('/a'), api.get('/b')]);
  expect(answers.map((answer) => answer.data)).toEqual(['ok', 'ok']);
  expect(calls.filter((url) => url.includes('/auth/refresh'))).toHaveLength(1);
  expect(getAccessToken()).toBe('new');
});

it('keeps the session when the connection drops while renewing it', async () => {
  serve((config) => (isRefresh(config) ? 'offline' : { status: 401, data: {} }));
  await expect(api.get('/a')).rejects.toThrow();
  expect(getAccessToken()).toBe('old');
});

it('forgets the session when it is over', async () => {
  serve(() => ({ status: 401, data: {} }));
  await expect(api.get('/a')).rejects.toThrow();
  expect(getAccessToken()).toBeNull();
});

it('puts no token in the cookie that the server of the dashboard sees', () => {
  expect(document.cookie).toMatch(/=1$/);
  expect(document.cookie).not.toContain('old');
});

it('shows what the API says, and never technical text', async () => {
  const messageFor = async (status: number, data: unknown) => {
    serve(() => ({ status, data }));
    return api.get('/a').catch((error) => getApiErrorMessage(error, 'Try again'));
  };
  expect(await messageFor(409, { detail: 'Already published' })).toBe('Already published');
  expect(await messageFor(422, { detail: [{ msg: 'Value error, Wrong date' }] })).toBe('Wrong date');
  expect(await messageFor(500, '<html>')).toBe('Try again');
  serve(() => 'offline');
  expect(await api.get('/a').catch(getApiErrorMessage)).toMatch(/Cannot reach the server/);
});
