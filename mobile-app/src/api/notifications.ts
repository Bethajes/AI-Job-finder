import { NotificationPreferences, NotificationsResponse } from '../types';
import apiClient from './client';

export const notificationsApi = {
  async list(page: number, limit = 20): Promise<NotificationsResponse> {
    const { data } = await apiClient.get<NotificationsResponse>('/notifications', {
      params: { page, limit },
    });
    return data;
  },

  async markRead(id: string): Promise<void> {
    await apiClient.post(`/notifications/${id}/read`);
  },

  async markAllRead(): Promise<void> {
    await apiClient.post('/notifications/read-all');
  },

  async preferences(): Promise<NotificationPreferences> {
    const { data } = await apiClient.get<NotificationPreferences>(
      '/users/me/notification-preferences',
    );
    return data;
  },

  async updatePreferences(
    changes: Partial<NotificationPreferences>,
  ): Promise<NotificationPreferences> {
    const { data } = await apiClient.put<NotificationPreferences>(
      '/users/me/notification-preferences',
      changes,
    );
    return data;
  },

  async registerDevice(token: string, type: string): Promise<void> {
    await apiClient.post('/device-tokens', { device_token: token, device_type: type });
  },

  async removeDevice(token: string): Promise<void> {
    await apiClient.delete('/device-tokens', { data: { device_token: token } });
  },
};
