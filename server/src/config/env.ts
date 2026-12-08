import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');
const serverEnvPath = path.resolve(__dirname, '../../.env');

// Avoid letting an empty shell variable block .env loading
if (process.env.MONGODB_URI === '') {
  delete process.env.MONGODB_URI;
}
if (process.env.JWT_SECRET === '') {
  delete process.env.JWT_SECRET;
}

const loadedEnvFiles: string[] = [];

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
  loadedEnvFiles.push(rootEnvPath);
}
if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
  loadedEnvFiles.push(serverEnvPath);
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(8080),
  // Number of reverse proxies in front of the app (e.g. Vercel rewrite + Caddy = 2)
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().optional().default(''),
  MONGODB_DB_NAME: z.string().trim().min(1).default('lostfound_detective'),
  JWT_SECRET: z.string().optional().default(''),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(8).max(14).default(10),
  UPLOAD_MAX_SIZE_MB: z.coerce.number().positive().max(20).default(5),
  STORAGE_PROVIDER: z.enum(['local', 'gcs']).default('local'),
  GCS_BUCKET_NAME: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL_VISION: z.string().default('gemini-2.5-flash'),
  GEMINI_MODEL_TEXT: z.string().default('gemini-2.5-flash'),
  GOOGLE_MAPS_SERVER_API_KEY: z.string().optional().default(''),
  VITE_GOOGLE_MAPS_API_KEY: z.string().optional().default(''),
  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default('')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid server environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  const missing: string[] = [];
  if (!parsed.data.MONGODB_URI) missing.push('MONGODB_URI');
  if (!parsed.data.JWT_SECRET || parsed.data.JWT_SECRET.length < 16) {
    missing.push('JWT_SECRET (minimum 16 characters)');
  }
  // Local storage is fine on hosts with a persistent disk (e.g. EC2); GCS needs a bucket.
  if (parsed.data.STORAGE_PROVIDER === 'gcs' && !isConfiguredValue(parsed.data.GCS_BUCKET_NAME)) {
    missing.push('GCS_BUCKET_NAME');
  }
  if (missing.length > 0) {
    console.error(`Missing required production environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

export function isConfiguredValue(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !/^(your_|replace_with_|placeholder|<)/i.test(trimmed);
}

export const env = {
  ...parsed.data,
  allowedOrigins: Array.from(
    new Set([
      parsed.data.CLIENT_URL,
      ...parsed.data.ALLOWED_ORIGINS.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    ])
  )
};

export function getSafeEnvDiagnostics() {
  return {
    envFilesDetected: loadedEnvFiles.map((filePath) => path.basename(path.dirname(filePath)) + '/' + path.basename(filePath)),
    rootEnvExists: fs.existsSync(rootEnvPath),
    mongoUriPresent: isConfiguredValue(env.MONGODB_URI),
    jwtSecretPresent: isConfiguredValue(env.JWT_SECRET),
    targetDatabase: env.MONGODB_DB_NAME
  };
}

export function getJwtSecret(): string {
  if (env.JWT_SECRET && env.JWT_SECRET.length >= 16) {
    return env.JWT_SECRET;
  }
  if (env.NODE_ENV === 'test') {
    return 'test-only-ephemeral-jwt-secret-min-32-chars';
  }
  throw new Error('JWT_SECRET is not configured (minimum 16 characters required).');
}

/**
 * Origin check supporting exact entries and simple "*" wildcards in ALLOWED_ORIGINS,
 * e.g. "https://lostandfound*.vercel.app" for Vercel production + preview domains.
 */
export function isOriginAllowed(origin: string): boolean {
  return env.allowedOrigins.some((allowed) => {
    if (!allowed.includes('*')) return allowed === origin;
    const pattern = allowed.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[a-z0-9-]*');
    return new RegExp(`^${pattern}$`, 'i').test(origin);
  });
}

export type EnvConfig = typeof env;
