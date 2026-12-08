import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../../config/env.js';
import { detectImageSignature } from '../../integrations/storageProvider.js';
import { AppError } from '../../utils/appError.js';

const ALLOWED_CLIENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif'
]);

export interface ValidatedUploadFile {
  buffer: Buffer;
  originalName: string;
  detectedMimeType: string;
  extension: string;
}

declare global {
  namespace Express {
    interface Request {
      validatedImage?: ValidatedUploadFile;
    }
  }
}

const maxBytes = env.UPLOAD_MAX_SIZE_MB * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 1
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_CLIENT_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(
        new AppError(
          'Unsupported image format. Allowed formats: JPEG, PNG, WEBP, GIF.',
          400,
          'UNSUPPORTED_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  }
});

export function optionalSingleImageUpload(fieldName = 'image') {
  const middleware = upload.single(fieldName);

  return (req: Request, res: Response, next: NextFunction): void => {
    middleware(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            next(
              new AppError(
                `Image exceeds maximum allowed size of ${env.UPLOAD_MAX_SIZE_MB} MB.`,
                400,
                'FILE_TOO_LARGE'
              )
            );
            return;
          }
          next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
          return;
        }
        next(err);
        return;
      }

      if (!req.file) {
        next();
        return;
      }

      const signature = detectImageSignature(req.file.buffer);
      if (!signature) {
        next(
          new AppError(
            'File content failed image signature verification. Upload a valid JPEG, PNG, WEBP, or GIF image.',
            400,
            'INVALID_IMAGE_SIGNATURE'
          )
        );
        return;
      }

      req.validatedImage = {
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        detectedMimeType: signature.mimeType,
        extension: signature.extension
      };
      next();
    });
  };
}
