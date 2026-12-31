import axios from "axios";
import { API_BASE_URL } from "@/lib/config";
import type { LoginFormValues } from "@/lib/validations";

/**
 * Deletes an account without the app or the dashboard. The session that this
 * needs is never stored in the browser, and it ends if nothing was deleted.
 */
export async function deleteAccount({ email, password }: LoginFormValues): Promise<void> {
  const { data } = await axios.post<{ access_token: string }>(
    `${API_BASE_URL}/auth/login`,
    { email, password }
  );
  const headers = { Authorization: `Bearer ${data.access_token}` };
  try {
    await axios.delete(`${API_BASE_URL}/users/me`, { data: { password }, headers });
  } catch (error) {
    await axios.post(`${API_BASE_URL}/auth/logout`, null, { headers }).catch(() => undefined);
    throw error;
  }
}
