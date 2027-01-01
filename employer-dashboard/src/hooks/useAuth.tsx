"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import api, {
  WrongAccountError,
  clearTokens,
  getAccessToken,
  storeTokens,
} from "@/lib/api";
import type { AuthTokens, User } from "@/types";
import { t, useLanguage } from "@/i18n";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** `next` is a path on this site to open instead of the home page. */
  login: (email: string, password: string, next?: string) => Promise<void>;
  register: (data: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

export interface RegisterPayload {
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  password: string;
  accepts_terms: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(): Promise<User> {
  const res = await api.get<User>("/auth/me");
  return res.data;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const language = useLanguage();

  // Emails and notifications come in the language that was chosen here.
  useEffect(() => {
    if (!user || user.language === language) return;
    let cancelled = false;
    api
      .patch<User>("/users/me", { language })
      .then(({ data }) => !cancelled && setUser(data))
      .catch(() => undefined); // Tried again when the page is opened the next time.
    return () => {
      cancelled = true;
    };
  }, [user, language]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      if (!getAccessToken()) {
        setIsLoading(false);
        return;
      }
      try {
        const me = await fetchMe();
        if (!cancelled) setUser(me);
      } catch {
        clearTokens();
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string, next?: string) => {
      const res = await api.post<AuthTokens>("/auth/login", { email, password });
      storeTokens(res.data);
      const me = await fetchMe();
      if (me.role !== "employer") {
        clearTokens();
        throw new WrongAccountError(
          me.role === "admin"
            ? t("Administrators sign in to the separate admin dashboard")
            : t("This dashboard is for employers. Job seekers use the JobFinder app")
        );
      }
      setUser(me);
      router.push(next ?? "/dashboard");
    },
    [router]
  );

  const register = useCallback(
    async (data: RegisterPayload) => {
      const res = await api.post<AuthTokens>("/auth/register", {
        ...data,
        phone: data.phone || undefined,
        role: "employer",
        language,
      });
      storeTokens(res.data);
      const me = await fetchMe();
      if (me.role !== "employer") {
        clearTokens();
        throw new WrongAccountError(t("This dashboard is for employer accounts only"));
      }
      setUser(me);
      router.push("/dashboard");
    },
    [router, language]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // token may already be invalid; proceed with local cleanup
    }
    clearTokens();
    queryClient.clear(); // the next person on this browser must not see this data
    setUser(null);
    router.push("/login");
  }, [router, queryClient]);

  const value = useMemo(
    () => ({ user, isLoading, isAuthenticated: !!user, login, register, logout, setUser }),
    [user, isLoading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
