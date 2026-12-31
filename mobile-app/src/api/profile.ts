import { AxiosError } from 'axios';

import { UPLOAD_TIMEOUT_MS } from '../config';
import { appendFile } from '../services/fileUpload';
import {
  PickedFile,
  ProfileCompleteness,
  ReferenceData,
  Resume,
  SeekerProfile,
  SeekerProfileUpdate,
} from '../types';
import apiClient from './client';

const EMPTY_PROFILE: SeekerProfile = {
  title: null,
  bio: null,
  skills: null,
  languages: null,
  experience_years: null,
  education: null,
  work_experience: null,
  city: null,
  profile_picture_url: null,
};

function fileForm(file: PickedFile): FormData {
  const form = new FormData();
  appendFile(form, 'file', file);
  return form;
}

export const profileApi = {
  async get(): Promise<SeekerProfile> {
    try {
      const { data } = await apiClient.get<SeekerProfile>('/profiles/me/job-seeker');
      return data;
    } catch (error) {
      // Someone who has not filled in anything yet.
      if (error instanceof AxiosError && error.response?.status === 404) return EMPTY_PROFILE;
      throw error;
    }
  },

  /** Only the fields that are sent change. */
  async update(payload: SeekerProfileUpdate): Promise<SeekerProfile> {
    const { data } = await apiClient.put<SeekerProfile>('/profiles/me/job-seeker', payload);
    return data;
  },

  async completeness(): Promise<ProfileCompleteness> {
    const { data } = await apiClient.get<ProfileCompleteness>(
      '/profiles/me/job-seeker/completeness',
    );
    return data;
  },

  async uploadPhoto(file: PickedFile): Promise<void> {
    await apiClient.post('/profiles/me/job-seeker/photo', fileForm(file), {
      timeout: UPLOAD_TIMEOUT_MS,
    });
  },

  async removePhoto(): Promise<void> {
    await apiClient.delete('/profiles/me/job-seeker/photo');
  },

  async resumes(): Promise<Resume[]> {
    const { data } = await apiClient.get<Resume[]>('/profiles/me/resumes');
    return data;
  },

  async uploadResume(file: PickedFile): Promise<Resume> {
    const { data } = await apiClient.post<Resume>('/profiles/me/resumes', fileForm(file), {
      timeout: UPLOAD_TIMEOUT_MS,
    });
    return data;
  },

  /** Replaces the one that was made before. */
  async makeResume(): Promise<Resume> {
    const { data } = await apiClient.post<Resume>('/profiles/me/resumes/from-profile');
    return data;
  },

  async setDefaultResume(id: string): Promise<void> {
    await apiClient.post(`/profiles/me/resumes/${id}/default`);
  },

  async removeResume(id: string): Promise<void> {
    await apiClient.delete(`/profiles/me/resumes/${id}`);
  },

  async reference(): Promise<ReferenceData> {
    const { data } = await apiClient.get<ReferenceData>('/meta/reference');
    return data;
  },
};
