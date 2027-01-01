import apiClient from './client';
import {
  LoginPayload,
  MessageResponse,
  RefreshTokenPayload,
  RegisterPayload,
  TokenResponse,
  User,
} from '../types';

export const authApi = {
  async register(payload: RegisterPayload): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>(
      '/auth/register',
      payload,
    );
    return data;
  },

  async login(payload: LoginPayload): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>('/auth/login', payload);
    return data;
  },

  async refresh(payload: RefreshTokenPayload): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>(
      '/auth/refresh',
      payload,
    );
    return data;
  },

  async me(): Promise<User> {
    const { data } = await apiClient.get<User>('/auth/me');
    return data;
  },

  async logout(): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/logout');
    return data;
  },

  async forgotPassword(email: string): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/forgot-password', { email });
    return data;
  },

  async resendVerification(): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/resend-verification');
    return data;
  },

  async logoutEverywhere(): Promise<void> {
    await apiClient.post('/auth/logout-all');
  },

  async updateAccount(
    payload: Partial<Pick<User, 'first_name' | 'last_name' | 'phone' | 'language'>>,
  ): Promise<User> {
    const { data } = await apiClient.patch<User>('/users/me', payload);
    return data;
  },

  async changePassword(payload: {
    current_password: string;
    new_password: string;
  }): Promise<void> {
    await apiClient.post('/users/me/change-password', payload);
  },

  async deleteAccount(password: string): Promise<void> {
    await apiClient.delete('/users/me', { data: { password } });
  },
};
