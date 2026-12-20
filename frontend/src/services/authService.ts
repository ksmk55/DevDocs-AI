import { DEMO_ACCOUNT_CREDENTIALS } from '../mock/users';
import { mockRepository } from '../mock/repository';
import type { AuthSession, User } from '../types';
import { API_CONFIG, ApiClientError, apiClient, simulateMockLatency } from './apiClient';

const SESSION_KEY = 'devdocs_ai_demo_session_v1';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

function saveSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

function loadSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const authService = {
  getStoredSession(): AuthSession | null {
    return loadSession();
  },

  async verifyCurrentSession(): Promise<AuthSession | null> {
    if (API_CONFIG.useMockServices) {
      return loadSession();
    }
    try {
      const res = await apiClient.get<{ user: User }>('/auth/me');
      const session: AuthSession = {
        user: res.user,
        token: 'httponly-cookie',
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        isDemo: res.user.isDemo,
      };
      saveSession(session);
      return session;
    } catch {
      saveSession(null);
      return null;
    }
  },

  async login(payload: LoginPayload): Promise<AuthSession> {
    if (!API_CONFIG.useMockServices) {
      const res = await apiClient.post<{ user: User; expiresAt: string; isDemo: boolean }>(
        '/auth/login',
        payload
      );
      const session: AuthSession = {
        user: res.user,
        token: 'httponly-cookie',
        expiresAt: res.expiresAt,
        isDemo: res.isDemo,
      };
      saveSession(session);
      return session;
    }

    await simulateMockLatency(220);

    const normalizedEmail = payload.email.trim().toLowerCase();
    const state = mockRepository.getState();

    const existing = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    const isDemoCreds =
      normalizedEmail === DEMO_ACCOUNT_CREDENTIALS.email.toLowerCase() &&
      payload.password === DEMO_ACCOUNT_CREDENTIALS.password;

    if (
      !existing ||
      (normalizedEmail === DEMO_ACCOUNT_CREDENTIALS.email && !isDemoCreds && payload.password.length < 6)
    ) {
      throw new ApiClientError({
        message: 'Invalid demo credentials. Try the demo account button or verify your email and password.',
        code: 'INVALID_CREDENTIALS',
        status: 401,
      });
    }

    if (normalizedEmail === DEMO_ACCOUNT_CREDENTIALS.email && !isDemoCreds) {
      throw new ApiClientError({
        message: `Incorrect password for demo account. Use "${DEMO_ACCOUNT_CREDENTIALS.password}" or click Demo Login.`,
        code: 'INVALID_CREDENTIALS',
        status: 401,
      });
    }

    const session: AuthSession = {
      user: existing,
      token: 'demo-local-token-phase1',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      isDemo: true,
    };

    saveSession(session);
    return session;
  },

  async loginWithDemoAccount(): Promise<AuthSession> {
    return this.login({
      email: DEMO_ACCOUNT_CREDENTIALS.email,
      password: DEMO_ACCOUNT_CREDENTIALS.password,
    });
  },

  async register(payload: RegisterPayload): Promise<AuthSession> {
    if (!API_CONFIG.useMockServices) {
      const res = await apiClient.post<{ user: User; expiresAt: string; isDemo: boolean }>(
        '/auth/register',
        payload
      );
      const session: AuthSession = {
        user: res.user,
        token: 'httponly-cookie',
        expiresAt: res.expiresAt,
        isDemo: res.isDemo,
      };
      saveSession(session);
      return session;
    }

    await simulateMockLatency(260);

    const normalizedEmail = payload.email.trim().toLowerCase();
    const state = mockRepository.getState();
    const duplicate = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (duplicate) {
      throw new ApiClientError({
        message: 'An account with this email already exists in the demo workspace.',
        code: 'EMAIL_EXISTS',
        status: 409,
      });
    }

    const newUser: User = {
      id: `usr-demo-${Date.now()}`,
      email: normalizedEmail,
      name: payload.name.trim(),
      title: 'Software Developer',
      company: 'Demo Workspace',
      avatarInitials: buildInitials(payload.name),
      createdAt: new Date().toISOString(),
      isDemo: true,
    };

    mockRepository.update((draft) => {
      draft.users.push(newUser);
    });

    const session: AuthSession = {
      user: newUser,
      token: 'demo-local-token-phase1',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      isDemo: true,
    };

    saveSession(session);
    return session;
  },

  async logout(): Promise<void> {
    if (!API_CONFIG.useMockServices) {
      await apiClient.post('/auth/logout').catch(() => undefined);
      saveSession(null);
      return;
    }
    await simulateMockLatency(80);
    saveSession(null);
  },

  async updateProfile(updates: Partial<Pick<User, 'name' | 'title' | 'company'>>): Promise<User> {
    if (!API_CONFIG.useMockServices) {
      const res = await apiClient.patch<{ user: User }>('/auth/me', updates);
      const current = loadSession();
      if (current) {
        saveSession({ ...current, user: res.user });
      }
      return res.user;
    }

    await simulateMockLatency(180);
    const current = loadSession();
    if (!current) {
      throw new ApiClientError({
        message: 'No active demo session.',
        code: 'UNAUTHORIZED',
        status: 401,
      });
    }

    let updatedUser: User = current.user;
    mockRepository.update((draft) => {
      const idx = draft.users.findIndex((u) => u.id === current.user.id);
      if (idx !== -1) {
        const nextName = updates.name?.trim() || draft.users[idx].name;
        updatedUser = {
          ...draft.users[idx],
          ...updates,
          name: nextName,
          avatarInitials: buildInitials(nextName),
        };
        draft.users[idx] = updatedUser;
      }
    });

    saveSession({ ...current, user: updatedUser });
    return updatedUser;
  },
};
