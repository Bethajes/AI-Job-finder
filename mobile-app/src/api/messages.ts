import { ChatMessage, MessagesResponse } from '../types';
import apiClient from './client';

const path = (applicationId: string) => `/applications/${applicationId}/messages`;

export const messagesApi = {
  /** Newest first. */
  async list(applicationId: string, page: number): Promise<MessagesResponse> {
    const { data } = await apiClient.get<MessagesResponse>(path(applicationId), {
      params: { page },
    });
    return data;
  },

  async send(applicationId: string, body: string): Promise<ChatMessage> {
    const { data } = await apiClient.post<ChatMessage>(path(applicationId), { body });
    return data;
  },

  async markRead(applicationId: string): Promise<void> {
    await apiClient.post(`${path(applicationId)}/read`);
  },

  async setBlocked(applicationId: string, blocked: boolean): Promise<void> {
    const url = `${path(applicationId)}/block`;
    await (blocked ? apiClient.put(url) : apiClient.delete(url));
  },

  async report(
    applicationId: string,
    messageId: string,
    reason: string,
    details: string,
  ): Promise<void> {
    await apiClient.post(`${path(applicationId)}/${messageId}/report`, {
      reason,
      details: details || null,
    });
  },
};
