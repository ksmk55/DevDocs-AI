import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { API_CONFIG } from '../services/apiClient';
import { authService, type LoginPayload, type RegisterPayload } from '../services/authService';
import type { AuthSession, User } from '../types';

interface AuthContextValue {
  session: AuthSession | null;
  user: User | null;
  isAuthenticated: boolean;
  isHydrating: boolean;
  login: (payload: LoginPayload) => Promise<AuthSession>;
  loginDemo: () => Promise<AuthSession>;
  register: (payload: RegisterPayload) => Promise<AuthSession>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<User, 'name' | 'title' | 'company'>>) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthSession | null>(() => authService.getStoredSession());
  const [isHydrating, setIsHydrating] = useState<boolean>(() => !API_CONFIG.useMockServices);

  useEffect(() => {
    if (API_CONFIG.useMockServices) return;
    let active = true;
    authService
      .verifyCurrentSession()
      .then((verified) => {
        if (active) setSession(verified);
      })
      .finally(() => {
        if (active) setIsHydrating(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const nextSession = await authService.login(payload);
      setSession(nextSession);
      await queryClient.invalidateQueries();
      return nextSession;
    },
    [queryClient]
  );

  const loginDemo = useCallback(async () => {
    const nextSession = await authService.loginWithDemoAccount();
    setSession(nextSession);
    await queryClient.invalidateQueries();
    return nextSession;
  }, [queryClient]);

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const nextSession = await authService.register(payload);
      setSession(nextSession);
      await queryClient.invalidateQueries();
      return nextSession;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setSession(null);
    queryClient.clear();
  }, [queryClient]);

  const updateProfile = useCallback(
    async (updates: Partial<Pick<User, 'name' | 'title' | 'company'>>) => {
      const updatedUser = await authService.updateProfile(updates);
      setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
      return updatedUser;
    },
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: Boolean(session),
      isHydrating,
      login,
      loginDemo,
      register,
      logout,
      updateProfile,
    }),
    [session, isHydrating, login, loginDemo, register, logout, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
