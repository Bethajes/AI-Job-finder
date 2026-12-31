import axios from "axios";
import { API_BASE_URL } from "@/lib/config";
import { SESSION_COOKIE, isPublicPage } from "@/lib/navigation";
import { t, translate } from "@/i18n";

export const ACCESS_TOKEN_KEY = "accessToken";
export const REFRESH_TOKEN_KEY = "refreshToken";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

/** Resolve file URLs returned by the API (relative uploads vs absolute). */
export function resolveFileUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return new URL(url, API_BASE_URL.replace(/\/api\/v1$/, "")).toString();
}

const api = axios.create({
  baseURL: API_BASE_URL,
  // Repeats a parameter for each value: status=a&status=b
  paramsSerializer: { indexes: null },
});

/**
 * Tells the server that someone is signed in, so that it can redirect. It is
 * only a marker: the token itself is never sent to this site.
 */
function setSessionMarker() {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${SESSION_COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax${secure}`;
}

export function storeTokens(tokens: { access_token: string; refresh_token: string }) {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
  setSessionMarker();
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0`;
}

let refreshPromise: Promise<string | null> | null = null;

/** A new access token, or null when the session is over. Throws without a connection. */
async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return null;
  try {
    const res = await axios.post(`${API_BASE_URL}/auth/refresh`, {
      refresh_token: refreshToken,
    });
    const tokens = res.data as { access_token: string; refresh_token: string };
    storeTokens(tokens);
    return tokens.access_token;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return null;
    throw error;
  }
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retry &&
      typeof window !== "undefined" &&
      !/\/auth\/(login|register|refresh|logout|forgot-password|reset-password|verify-email)/.test(
        original.url
      )
    ) {
      original._retry = true;
      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
      const token = await refreshPromise;
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
      clearTokens();
      if (isPublicPage(window.location.pathname)) return Promise.reject(error);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- outside React tree (axios interceptor)
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

/** Signed in correctly, but with an account this dashboard does not serve. */
export class WrongAccountError extends Error {}

export function getApiErrorMessage(error: unknown, fallback = t("Something went wrong")): string {
  if (error instanceof WrongAccountError) return error.message;
  if (axios.isAxiosError(error) && !error.response) {
    return t('Cannot reach the server. Check your connection and try again.');
  }
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return translate(detail);
    if (Array.isArray(detail)) {
      const first = detail[0];
      if (first?.msg) return translate(String(first.msg).replace(/^Value error, /, ""));
    }
  }
  return fallback;
}

/** Save a private file. The request carries the token, which a link cannot. */
export async function downloadFile(path: string, fileName: string): Promise<void> {
  const { data } = await api.get<Blob>(path, { responseType: "blob" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default api;
