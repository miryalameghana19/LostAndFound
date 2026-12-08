import { GoogleGenAI } from '@google/genai';
import type { ZodSchema } from 'zod';
import { env, isConfiguredValue } from '../config/env.js';
import { logger } from '../utils/logger.js';

export type GeminiErrorCode =
  | 'GEMINI_NOT_CONFIGURED'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_QUOTA_EXCEEDED'
  | 'GEMINI_MALFORMED_RESPONSE'
  | 'GEMINI_UNAVAILABLE';

export class GeminiServiceError extends Error {
  public readonly code: GeminiErrorCode;
  public readonly statusCode: number;
  public readonly retryable: boolean;

  constructor(message: string, code: GeminiErrorCode, statusCode = 503, retryable = false) {
    super(message);
    this.name = 'GeminiServiceError';
    this.code = code;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export function isGeminiConfigured(): boolean {
  return isConfiguredValue(env.GEMINI_API_KEY);
}

/**
 * Sanitizes untrusted user text before embedding in prompts to mitigate prompt injection.
 */
export function sanitizeForPrompt(text: string, maxLength = 1500): string {
  const cleaned = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/<\/?user_input>/gi, '')
    .trim();
  return cleaned.slice(0, maxLength);
}

export interface GeminiClientAdapter {
  generateContent(params: {
    model: string;
    contents: unknown;
    systemInstruction?: string;
    responseMimeType?: string;
  }): Promise<{ text: string | undefined }>;
}

let cachedClient: GeminiClientAdapter | null = null;
let overrideClient: GeminiClientAdapter | null = null;

export function setGeminiClientOverride(adapter: GeminiClientAdapter | null): void {
  overrideClient = adapter;
}

function getGeminiAdapter(): GeminiClientAdapter {
  if (overrideClient) return overrideClient;

  if (!isGeminiConfigured()) {
    throw new GeminiServiceError(
      'Google Gemini API key is not configured on the server.',
      'GEMINI_NOT_CONFIGURED',
      503,
      false
    );
  }

  if (!cachedClient) {
    const sdk = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY.trim() });
    cachedClient = {
      async generateContent(params) {
        const res = await sdk.models.generateContent({
          model: params.model,
          contents: params.contents as never,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: params.responseMimeType ?? 'application/json',
            temperature: 0.2
          }
        });
        return { text: res.text };
      }
    };
  }

  return cachedClient;
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  return trimmed;
}

function classifyGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const message = err instanceof Error ? err.message : String(err);
  if (/timeout|aborted|ETIMEDOUT/i.test(message)) {
    return new GeminiServiceError(
      'Gemini AI request timed out.',
      'GEMINI_TIMEOUT',
      504,
      true
    );
  }
  if (/429|quota|rate limit|RESOURCE_EXHAUSTED/i.test(message)) {
    return new GeminiServiceError(
      'Gemini API quota temporarily exceeded.',
      'GEMINI_QUOTA_EXCEEDED',
      429,
      true
    );
  }
  return new GeminiServiceError(
    'Gemini AI service is currently unavailable.',
    'GEMINI_UNAVAILABLE',
    503,
    true
  );
}

export interface StructuredGeminiOptions<T> {
  model?: string;
  systemInstruction: string;
  contents: unknown;
  schema: ZodSchema<T>;
  timeoutMs?: number;
  maxRetries?: number;
}

export async function generateStructuredJson<T>(
  options: StructuredGeminiOptions<T>
): Promise<T> {
  const {
    model = env.GEMINI_MODEL_TEXT,
    systemInstruction,
    contents,
    schema,
    timeoutMs = 18000,
    maxRetries = 1
  } = options;

  const adapter = getGeminiAdapter();
  let lastError: GeminiServiceError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await Promise.race([
        adapter.generateContent({
          model,
          contents,
          systemInstruction,
          responseMimeType: 'application/json'
        }),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new GeminiServiceError('Gemini AI request timed out.', 'GEMINI_TIMEOUT', 504, true)),
            timeoutMs
          );
        })
      ]);

      if (timer) clearTimeout(timer);

      const rawText = response.text;
      if (!rawText) {
        throw new GeminiServiceError(
          'Gemini returned an empty response.',
          'GEMINI_MALFORMED_RESPONSE',
          502,
          false
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(extractJsonText(rawText));
      } catch {
        throw new GeminiServiceError(
          'Gemini returned invalid JSON output.',
          'GEMINI_MALFORMED_RESPONSE',
          502,
          false
        );
      }

      const validated = schema.safeParse(parsedJson);
      if (!validated.success) {
        throw new GeminiServiceError(
          'Gemini JSON output failed schema validation.',
          'GEMINI_MALFORMED_RESPONSE',
          502,
          false
        );
      }

      return validated.data;
    } catch (err) {
      if (timer) clearTimeout(timer);
      const classified = classifyGeminiError(err);
      lastError = classified;
      logger.warn('Gemini structured generation attempt failed.', {
        attempt: attempt + 1,
        code: classified.code,
        retryable: classified.retryable
      });

      if (!classified.retryable || attempt >= maxRetries) {
        throw classified;
      }
    }
  }

  throw (
    lastError ??
    new GeminiServiceError('Gemini request failed.', 'GEMINI_UNAVAILABLE', 503, false)
  );
}
