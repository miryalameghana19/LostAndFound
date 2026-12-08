import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Storage } from '@google-cloud/storage';
import { env } from '../config/env.js';
import type { IImageMetadata } from '../models/shared.schemas.js';
import { AppError } from '../utils/appError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

export interface StoredImageResult {
  imageUrl: string;
  imageMetadata: IImageMetadata;
}

export interface StorageProvider {
  readonly name: 'local' | 'gcs';
  readonly isPersistent: boolean;
  saveImage(file: {
    buffer: Buffer;
    originalName: string;
    detectedMimeType: string;
    extension: string;
  }): Promise<StoredImageResult>;
  deleteImage(storageKey: string): Promise<void>;
  readImage(storageKey: string): Promise<Buffer>;
}

/**
 * Inspects file magic bytes instead of trusting client-provided Content-Type headers.
 */
export function detectImageSignature(
  buffer: Buffer
): { mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'; extension: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: '.jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: '.png' };
  }

  // GIF: GIF87a / GIF89a
  const gifHeader = buffer.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { mimeType: 'image/gif', extension: '.gif' };
  }

  // WEBP: RIFF....WEBP
  const riffHeader = buffer.subarray(0, 4).toString('ascii');
  const webpHeader = buffer.subarray(8, 12).toString('ascii');
  if (riffHeader === 'RIFF' && webpHeader === 'WEBP') {
    return { mimeType: 'image/webp', extension: '.webp' };
  }

  return null;
}

class LocalUploadStorageProvider implements StorageProvider {
  public readonly name = 'local' as const;
  // Local filesystem is ephemeral on stateless containers such as Google Cloud Run.
  public readonly isPersistent = false;

  async saveImage(file: {
    buffer: Buffer;
    originalName: string;
    detectedMimeType: string;
    extension: string;
  }): Promise<StoredImageResult> {
    await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });

    const safeKey = `${crypto.randomUUID()}${file.extension}`;
    const targetPath = path.join(LOCAL_UPLOADS_DIR, safeKey);
    await fs.writeFile(targetPath, file.buffer);

    return {
      imageUrl: `/uploads/${safeKey}`,
      imageMetadata: {
        originalName: path.basename(file.originalName).slice(0, 255),
        mimeType: file.detectedMimeType,
        sizeBytes: file.buffer.length,
        storageProvider: 'local',
        storageKey: safeKey
      }
    };
  }

  async deleteImage(storageKey: string): Promise<void> {
    if (!storageKey) return;
    const safeBasename = path.basename(storageKey);
    const targetPath = path.join(LOCAL_UPLOADS_DIR, safeBasename);
    await fs.unlink(targetPath).catch(() => undefined);
  }

  async readImage(storageKey: string): Promise<Buffer> {
    const safeBasename = path.basename(storageKey);
    return fs.readFile(path.join(LOCAL_UPLOADS_DIR, safeBasename));
  }
}

let gcsClient: Storage | null = null;

function getGcsBucket() {
  if (!env.GCS_BUCKET_NAME.trim()) {
    throw new AppError(
      'GCS_BUCKET_NAME is required when STORAGE_PROVIDER=gcs.',
      503,
      'STORAGE_PROVIDER_UNCONFIGURED'
    );
  }
  if (!gcsClient) gcsClient = new Storage();
  return gcsClient.bucket(env.GCS_BUCKET_NAME.trim());
}

class GoogleCloudStorageProvider implements StorageProvider {
  public readonly name = 'gcs' as const;
  public readonly isPersistent = true;

  async saveImage(file: {
    buffer: Buffer;
    originalName: string;
    detectedMimeType: string;
    extension: string;
  }): Promise<StoredImageResult> {
    const storageKey = `${crypto.randomUUID()}${file.extension}`;
    const bucket = getGcsBucket();
    await bucket.file(storageKey).save(file.buffer, {
      resumable: false,
      metadata: {
        contentType: file.detectedMimeType,
        cacheControl: 'public, max-age=31536000, immutable'
      }
    });

    return {
      imageUrl: `https://storage.googleapis.com/${encodeURIComponent(bucket.name)}/${encodeURIComponent(storageKey)}`,
      imageMetadata: {
        originalName: path.basename(file.originalName).slice(0, 255),
        mimeType: file.detectedMimeType,
        sizeBytes: file.buffer.length,
        storageProvider: 'gcs',
        storageKey
      }
    };
  }

  async deleteImage(storageKey: string): Promise<void> {
    await getGcsBucket().file(path.basename(storageKey)).delete({ ignoreNotFound: true });
  }

  async readImage(storageKey: string): Promise<Buffer> {
    const [buffer] = await getGcsBucket().file(path.basename(storageKey)).download();
    return buffer;
  }
}

export function getStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === 'gcs') {
    if (!env.GCS_BUCKET_NAME.trim()) {
      throw new AppError(
        'GCS_BUCKET_NAME is required when STORAGE_PROVIDER=gcs.',
        503,
        'STORAGE_PROVIDER_UNCONFIGURED'
      );
    }
    return new GoogleCloudStorageProvider();
  }
  if (env.NODE_ENV === 'production') {
    throw new AppError(
      'Local image storage is ephemeral and disabled in production. Configure STORAGE_PROVIDER=gcs and GCS_BUCKET_NAME.',
      503,
      'PERSISTENT_STORAGE_REQUIRED'
    );
  }
  return new LocalUploadStorageProvider();
}
