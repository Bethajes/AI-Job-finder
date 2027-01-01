import { SavedSearch, SavedSearchFilters } from '../types';
import apiClient from './client';

export const savedSearchesApi = {
  async list(): Promise<SavedSearch[]> {
    const { data } = await apiClient.get<SavedSearch[]>('/saved-searches');
    return data;
  },

  async save(filters: SavedSearchFilters): Promise<SavedSearch> {
    const { data } = await apiClient.post<SavedSearch>('/saved-searches', filters);
    return data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/saved-searches/${id}`);
  },
};
