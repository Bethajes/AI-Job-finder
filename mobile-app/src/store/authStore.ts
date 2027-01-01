import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { authApi, setOnUnauthorized } from '../api';
import { t, useLanguage } from '../i18n';
import { showMessage } from '../components/common/Dialogs';
import { unregisterPush } from '../services/push';
import { queryClient } from '../services/queryClient';
import { LoginPayload, RegisterPayload, User } from '../types';
import {
  clearSession,
  getAccessToken,
  getCachedUser,
  saveTokens,
  saveUser,
} from '../utils/storage';
import { extractErrorMessage, isSessionInvalidError } from '../utils/errors';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  /** Counts how often somebody signed out since the app was opened. */
  signOuts: number;
  isBootstrapping: boolean;
  isLoading: boolean;
  error: string | null;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  /** After the server already ended every session. */
  endSession: () => Promise<void>;
  restoreSession: () => Promise<void>;
  /** Emails and notifications come in the language that was chosen in the app. */
  syncLanguage: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
}

const unauthenticatedState = {
  user: null,
  isAuthenticated: false,
};

const signedOut = ({ signOuts }: AuthState) => ({
  ...unauthenticatedState,
  isLoading: false,
  error: null,
  signOuts: signOuts + 1,
});

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      signOuts: 0,
      isBootstrapping: true,
      isLoading: false,
      error: null,

      login: async (payload) => {
        set({ isLoading: true, error: null });
        try {
          const tokens = await authApi.login(payload);
          await saveTokens(tokens);
          const user = await authApi.me();
          await saveUser(user);
          set({ user, isAuthenticated: true });
        } catch (error) {
          await clearSession();
          set({ error: extractErrorMessage(error, t('Invalid email or password.')) });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      register: async (payload) => {
        set({ isLoading: true, error: null });
        try {
          const tokens = await authApi.register({
            ...payload,
            language: useLanguage.getState().language ?? 'en',
          });
          await saveTokens(tokens);
          const user = await authApi.me();
          await saveUser(user);
          set({ user, isAuthenticated: true });
        } catch (error) {
          await clearSession();
          set({ error: extractErrorMessage(error, t('Registration failed. Please try again.')) });
          throw error;
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        await unregisterPush();
        await authApi.logout().catch(() => undefined);
        await clearSession();
        queryClient.clear();
        set(signedOut);
      },

      restoreSession: async () => {
        const [accessToken, cachedUser] = await Promise.all([
          getAccessToken(),
          getCachedUser(),
        ]);

        if (!accessToken) {
          if (cachedUser) await clearSession();
          set({ ...unauthenticatedState, isBootstrapping: false });
          return;
        }

        try {
          const user = await authApi.me();
          await saveUser(user);
          set({ user, isAuthenticated: true, isBootstrapping: false });
        } catch (error) {
          if (isSessionInvalidError(error)) {
            await clearSession();
            set({ ...unauthenticatedState, isBootstrapping: false });
            return;
          }
          if (cachedUser) {
            set({ user: cachedUser, isAuthenticated: true, isBootstrapping: false });
            return;
          }
          await clearSession();
          set({ ...unauthenticatedState, isBootstrapping: false });
        }
      },

      endSession: async () => {
        await clearSession();
        queryClient.clear();
        set(signedOut);
      },

      syncLanguage: async () => {
        const { language } = useLanguage.getState();
        const { user } = useAuthStore.getState();
        if (!user || !language || user.language === language) return;
        try {
          const updated = await authApi.updateAccount({ language });
          await saveUser(updated);
          set({ user: updated });
        } catch {
          // Tried again when the app starts the next time.
        }
      },

      refreshUserProfile: async () => {
        const user = await authApi.me();
        await saveUser(user);
        set({ user });
      },
    }),
    {
      name: 'auth-storage',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ user: state.user }),
    },
  ),
);

setOnUnauthorized(() => {
  const { isAuthenticated, isBootstrapping } = useAuthStore.getState();
  if (!isAuthenticated && !isBootstrapping) return;
  // The next person on this phone must not see this person's data.
  queryClient.clear();
  useAuthStore.setState(signedOut);
  showMessage(t('Your session ended. Sign in again.'));
});
