import { Query } from '@tanstack/react-query';
import axios, { AxiosError, AxiosHeaders, InternalAxiosRequestConfig } from 'axios';

import { applicationsApi, authApi, jobsApi } from '../api';
import apiClient from '../api/client';
import { setLanguage } from '../i18n';
import { jobsKeys } from '../hooks/useJobs';
import { persistOptions, queryClient } from '../services/queryClient';
import { useAuthStore } from '../store';
import { User } from '../types';
import { getAccessToken, getRefreshToken, saveTokens } from '../utils/storage';

type Reply = { status: number; data: unknown };

function answer(config: InternalAxiosRequestConfig, { status, data }: Reply) {
  const response = { status, data, statusText: '', headers: {}, config };
  if (status < 400) return Promise.resolve(response);
  return Promise.reject(new AxiosError('failed', undefined, config, null, response));
}

/** Stands in for the server. Returns the requests that reached it. */
function serve(handler: (config: InternalAxiosRequestConfig) => Reply | 'offline') {
  const requests: InternalAxiosRequestConfig[] = [];
  const adapter = (config: InternalAxiosRequestConfig) => {
    requests.push({ ...config, headers: new AxiosHeaders(config.headers) });
    const reply = handler(config);
    return reply === 'offline'
      ? Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config))
      : answer(config, reply);
  };
  apiClient.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
  return requests;
}

const fresh = { access_token: 'new', refresh_token: 'new-refresh', token_type: 'bearer' };
const isRefresh = (config: InternalAxiosRequestConfig) => config.url?.includes('/auth/refresh');
const isNew = (config: InternalAxiosRequestConfig) =>
  config.headers.Authorization === 'Bearer new';

beforeEach(async () => {
  await saveTokens({ access_token: 'old', refresh_token: 'old-refresh', token_type: 'bearer' });
  useAuthStore.setState({ isAuthenticated: true });
});
afterEach(() => queryClient.clear());

it('renews an expired session once for several requests', async () => {
  const requests = serve((config) => {
    if (isRefresh(config)) return { status: 200, data: fresh };
    return isNew(config) ? { status: 200, data: {} } : { status: 401, data: {} };
  });
  await Promise.all([authApi.me(), applicationsApi.summary()]);
  expect(requests.filter(isRefresh)).toHaveLength(1);
  expect(await getRefreshToken()).toBe('new-refresh');
});

it('signs out, and forgets what was loaded, when the session is over', async () => {
  serve(() => ({ status: 401, data: {} }));
  queryClient.setQueryData(['applications'], ['private']);
  await expect(authApi.me()).rejects.toThrow();
  expect(await getAccessToken()).toBeNull();
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
  expect(queryClient.getQueryData(['applications'])).toBeUndefined();
});

it('keeps the session when the connection drops while renewing it', async () => {
  serve((config) => (isRefresh(config) ? 'offline' : { status: 401, data: {} }));
  await expect(authApi.me()).rejects.toThrow();
  expect(await getRefreshToken()).toBe('old-refresh');
  expect(useAuthStore.getState().isAuthenticated).toBe(true);
});

it('signs out here even when the server cannot be reached', async () => {
  serve(() => 'offline');
  await useAuthStore.getState().logout();
  expect(await getAccessToken()).toBeNull();
  expect(useAuthStore.getState().user).toBeNull();
});

it('sends several choices of a filter as repeated parameters', async () => {
  const requests = serve(() => ({ status: 200, data: {} }));
  await jobsApi.search({ employment_type: ['contract', 'internship'] });
  expect(apiClient.getUri(requests[0])).toMatch(
    /employment_type=contract&employment_type=internship$/,
  );
});

it('sends an application as a form with a file', async () => {
  const requests = serve(() => ({ status: 201, data: {} }));
  await applicationsApi.apply(new FormData());
  expect(requests[0].data).toBeInstanceOf(FormData);
});

it('does not keep the recommended jobs, which say much about the person, in plain storage', () => {
  const kept = (queryKey: readonly unknown[]) =>
    persistOptions.dehydrateOptions?.shouldDehydrateQuery?.({
      queryKey,
      state: { status: 'success' },
    } as Query);
  expect(kept(jobsKeys.list({}))).toBe(true);
  expect(kept(jobsKeys.recommended)).toBe(false);
});

it('tells the server once when the language of the app differs from the account', async () => {
  const user = { id: 'u1', language: 'en' } as User;
  const update = jest
    .spyOn(authApi, 'updateAccount')
    .mockResolvedValue({ ...user, language: 'am' });
  useAuthStore.setState({ user, isAuthenticated: true });
  setLanguage('am');

  await useAuthStore.getState().syncLanguage();
  await useAuthStore.getState().syncLanguage();

  expect(update.mock.calls).toEqual([[{ language: 'am' }]]);
  expect(useAuthStore.getState().user?.language).toBe('am');
});
