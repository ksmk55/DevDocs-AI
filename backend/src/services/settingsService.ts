import { AppSettingsModel } from '../models/AppSettings.js';

export const settingsService = {
  async getByOwner(ownerId: string) {
    let doc = await AppSettingsModel.findOne({ ownerId });
    if (!doc) {
      doc = await AppSettingsModel.create({ ownerId });
    }
    const plain = doc.toObject();
    return {
      theme: plain.theme,
      sidebarCollapsed: plain.sidebarCollapsed,
      defaultProjectId: plain.defaultProjectId,
      notifications: { ...plain.notifications },
      assistant: { ...plain.assistant },
      privacy: { ...plain.privacy },
    };
  },

  async updateByOwner(ownerId: string, partial: Record<string, unknown>) {
    const existing = await this.getByOwner(ownerId);
    const merged = {
      theme: (partial.theme as 'light' | 'dark') ?? existing.theme,
      sidebarCollapsed:
        typeof partial.sidebarCollapsed === 'boolean'
          ? partial.sidebarCollapsed
          : existing.sidebarCollapsed,
      defaultProjectId:
        typeof partial.defaultProjectId === 'string'
          ? partial.defaultProjectId
          : existing.defaultProjectId,
      notifications: {
        ...existing.notifications,
        ...((partial.notifications as Record<string, boolean> | undefined) ?? {}),
      },
      assistant: {
        ...existing.assistant,
        ...((partial.assistant as Record<string, boolean> | undefined) ?? {}),
      },
      privacy: {
        ...existing.privacy,
        ...((partial.privacy as Record<string, boolean> | undefined) ?? {}),
      },
    };

    const updated = await AppSettingsModel.findOneAndUpdate(
      { ownerId },
      { $set: merged },
      { new: true, upsert: true }
    );

    const plain = updated.toObject();
    return {
      theme: plain.theme,
      sidebarCollapsed: plain.sidebarCollapsed,
      defaultProjectId: plain.defaultProjectId,
      notifications: { ...plain.notifications },
      assistant: { ...plain.assistant },
      privacy: { ...plain.privacy },
    };
  },
};
