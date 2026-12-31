import apiClient from './client';
import { UPLOAD_TIMEOUT_MS } from '../config';
import {
  Application,
  ApplicationDetail,
  ApplicationsSummary,
  MyApplicationsResponse,
} from '../types';

export interface MyApplicationsParams {
  page?: number;
  limit?: number;
  status?: string;
  job_title?: string;
}

export const applicationsApi = {
  /** POST /applications expects multipart/form-data built by buildApplicationForm(). */
  async apply(formData: FormData): Promise<Application> {
    const { data } = await apiClient.post<Application>(
      '/applications',
      formData,
      { timeout: UPLOAD_TIMEOUT_MS },
    );
    return data;
  },

  async listMine(
    params: MyApplicationsParams = {},
  ): Promise<MyApplicationsResponse> {
    const { data } = await apiClient.get<MyApplicationsResponse>(
      '/applications/me',
      { params },
    );
    return data;
  },

  async summary(): Promise<ApplicationsSummary> {
    const { data } = await apiClient.get<ApplicationsSummary>('/applications/me/summary');
    return data;
  },

  async getById(id: string): Promise<ApplicationDetail> {
    const { data } = await apiClient.get<ApplicationDetail>(`/applications/${id}`);
    return data;
  },

  async withdraw(id: string): Promise<void> {
    await apiClient.patch(`/applications/${id}/withdraw`, {});
  },
};
