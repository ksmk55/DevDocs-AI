import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export interface StorageAdapter {
  saveFromTempPath(tempPath: string, storageKey: string): Promise<void>;
  saveBuffer(buffer: Buffer, storageKey: string): Promise<void>;
  readBuffer(storageKey: string): Promise<Buffer>;
  deleteObject(storageKey: string): Promise<void>;
}

class LocalDiskStorageAdapter implements StorageAdapter {
  private readonly baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(process.cwd(), baseDir);
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const target = path.resolve(this.baseDir, normalized);
    if (!target.startsWith(this.baseDir)) {
      throw new AppError('Invalid storage key path traversal attempt.', 400, 'INVALID_STORAGE_KEY');
    }
    return target;
  }

  async saveFromTempPath(tempPath: string, storageKey: string): Promise<void> {
    const dest = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.rename(tempPath, dest).catch(async () => {
      // Cross-device fallback
      await fs.copyFile(tempPath, dest);
      await fs.unlink(tempPath).catch(() => undefined);
    });
  }

  async saveBuffer(buffer: Buffer, storageKey: string): Promise<void> {
    const dest = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, buffer);
  }

  async readBuffer(storageKey: string): Promise<Buffer> {
    const target = this.resolveSafePath(storageKey);
    return fs.readFile(target);
  }

  async deleteObject(storageKey: string): Promise<void> {
    const target = this.resolveSafePath(storageKey);
    await fs.unlink(target).catch(() => undefined);
  }
}

class ConfiguredObjectStoragePlaceholder implements StorageAdapter {
  async saveFromTempPath(): Promise<void> {
    throw new AppError(
      'External S3 object storage credentials are not configured in this environment.',
      501,
      'STORAGE_DRIVER_NOT_CONFIGURED'
    );
  }

  async saveBuffer(): Promise<void> {
    throw new AppError('External S3 object storage is not configured.', 501, 'STORAGE_DRIVER_NOT_CONFIGURED');
  }

  async readBuffer(): Promise<Buffer> {
    throw new AppError('External S3 object storage is not configured.', 501, 'STORAGE_DRIVER_NOT_CONFIGURED');
  }

  async deleteObject(): Promise<void> {
    return;
  }
}

export function createStorageAdapter(): StorageAdapter {
  if (env.STORAGE_DRIVER === 's3') {
    return new ConfiguredObjectStoragePlaceholder();
  }
  return new LocalDiskStorageAdapter(env.UPLOAD_DIR);
}

export const storageAdapter = createStorageAdapter();
