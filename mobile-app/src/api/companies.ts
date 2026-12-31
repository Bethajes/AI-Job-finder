import { Company } from '../types';
import apiClient from './client';

export const companiesApi = {
  async get(slug: string): Promise<Company> {
    const { data } = await apiClient.get<Company>(`/companies/${encodeURIComponent(slug)}`);
    return data;
  },

  async followed(): Promise<Company[]> {
    const { data } = await apiClient.get<Company[]>('/companies/followed');
    return data;
  },

  async follow(id: string): Promise<void> {
    await apiClient.put(`/companies/${id}/follow`);
  },

  async unfollow(id: string): Promise<void> {
    await apiClient.delete(`/companies/${id}/follow`);
  },
};
