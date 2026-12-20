import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios';

export interface ApiErrorPayload {
  message: string;
  code: string;
  status: number;
  details?: Record<string, string>;
}

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, string>;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.code = payload.code;
    this.status = payload.status;
    this.details = payload.details;
  }
}

const isTestEnv = import.meta.env.MODE === 'test';
const explicitMockFlag = import.meta.env.VITE_USE_MOCK;

export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  useMockServices:
    explicitMockFlag === 'true' ? true : explicitMockFlag === 'false' ? false : isTestEnv,
};

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('devdocs_csrf='));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

class HttpApiClient {
  private readonly client: AxiosInstance;
  private refreshPromise: Promise<void> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_CONFIG.baseURL,
      timeout: 30000,
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.client.interceptors.request.use((config) => {
      const method = (config.method ?? 'get').toUpperCase();
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const csrf = readCsrfCookie();
        if (csrf) {
          config.headers.set('X-CSRF-Token', csrf);
        }
      }
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      async (
        error: AxiosError<{
          message?: string;
          code?: string;
          error?: { message?: string; code?: string; details?: Record<string, string> };
        }>
      ) => {
        const originalConfig = error.config as
          | (AxiosRequestConfig & { _retry?: boolean })
          | undefined;

        if (
          error.response?.status === 401 &&
          originalConfig &&
          !originalConfig._retry &&
          !String(originalConfig.url ?? '').includes('/auth/')
        ) {
          originalConfig._retry = true;
          try {
            if (!this.refreshPromise) {
              this.refreshPromise = this.client
                .post('/auth/refresh')
                .then(() => undefined)
                .finally(() => {
                  this.refreshPromise = null;
                });
            }
            await this.refreshPromise;
            return await this.client.request(originalConfig);
          } catch {
            // Fall through to structured 401 error
          }
        }

        const status = error.response?.status ?? 500;
        const nested = error.response?.data?.error;
        const message =
          nested?.message ??
          error.response?.data?.message ??
          error.message ??
          'An unexpected network error occurred.';
        const code = nested?.code ?? error.response?.data?.code ?? 'REQUEST_FAILED';

        return Promise.reject(
          new ApiClientError({
            message,
            code,
            status,
            details: nested?.details,
          })
        );
      }
    );
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.get<{ data: T }>(url, config);
    return res.data.data;
  }

  async getBlob(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<{ blob: Blob; filename?: string }> {
    const res = await this.client.get<Blob>(url, {
      ...config,
      responseType: 'blob',
    });
    const disposition = res.headers['content-disposition'] as string | undefined;
    const match = disposition?.match(/filename="?([^";]+)"?/i);
    return {
      blob: res.data,
      filename: match?.[1],
    };
  }

  async post<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.post<{ data: T }>(url, body, config);
    return res.data.data;
  }

  async postForm<T>(url: string, formData: FormData, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.post<{ data: T }>(url, formData, {
      ...config,
      headers: {
        ...config?.headers,
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data.data;
  }

  async patch<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.patch<{ data: T }>(url, body, config);
    return res.data.data;
  }

  async delete<T = void>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.client.delete<{ data?: T }>(url, config);
    return (res.data?.data ?? undefined) as T;
  }
}

export const apiClient = new HttpApiClient();

export async function simulateMockLatency(ms = 160): Promise<void> {
  if (import.meta.env.MODE === 'test') {
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, ms));
}
