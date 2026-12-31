import apiClient from './client';
import {
  JobDetailResponse,
  JobFilters,
  JobSearchResponse,
} from '../types';

export interface JobSearchParams extends JobFilters {
  page?: number;
  limit?: number;
}

export const jobsApi = {
  async search(params: JobSearchParams = {}): Promise<JobSearchResponse> {
    const { data } = await apiClient.get<JobSearchResponse>('/jobs/search', {
      params,
    });
    return data;
  },

  async getById(jobId: string, includeRelated = true): Promise<JobDetailResponse> {
    const { data } = await apiClient.get<JobDetailResponse>(`/jobs/${jobId}`, {
      params: includeRelated ? undefined : { include_related: false },
    });
    return data;
  },

  async report(jobId: string, reason: string, details: string): Promise<void> {
    await apiClient.post(`/jobs/${jobId}/report`, { reason, details: details || null });
  },
};
