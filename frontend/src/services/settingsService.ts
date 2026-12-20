import { mockRepository } from '../mock/repository';
import type { AppSettings } from '../types';
import { API_CONFIG, apiClient, simulateMockLatency } from './apiClient';

export const settingsService = {
  getSettings(): AppSettings {
    return mockRepository.getState().settings;
  },

  async fetchSettings(): Promise<AppSettings> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.get<AppSettings>('/settings');
    }
    return this.getSettings();
  },

  async updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    if (!API_CONFIG.useMockServices) {
      return apiClient.patch<AppSettings>('/settings', partial);
    }

    await simulateMockLatency(120);
    let nextSettings = mockRepository.getState().settings;
    mockRepository.update((draft) => {
      draft.settings = {
        ...draft.settings,
        ...partial,
        notifications: {
          ...draft.settings.notifications,
          ...(partial.notifications ?? {}),
        },
        assistant: {
          ...draft.settings.assistant,
          ...(partial.assistant ?? {}),
        },
        privacy: {
          ...draft.settings.privacy,
          ...(partial.privacy ?? {}),
        },
      };
      nextSettings = draft.settings;
    });
    return nextSettings;
  },

  async resetDemoWorkspace(): Promise<void> {
    await simulateMockLatency(160);
    mockRepository.reset();
  },
};
