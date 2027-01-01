import apiClient from './client';

/** Each is empty until there is one. */
export interface About {
  terms_url: string | null;
  privacy_url: string | null;
  support_email: string | null;
}

export const aboutApi = {
  async get(): Promise<About> {
    const { data } = await apiClient.get<About>('/meta/about');
    return data;
  },
};
