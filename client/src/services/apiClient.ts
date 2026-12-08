const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1';

export const AUTH_TOKEN_KEY = 'lfd_auth_token';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage unavailability in restricted environments
  }
}

export interface HealthResponse {
  success: boolean;
  data: {
    service: string;
    status: string;
    environment: string;
    uptimeSeconds: number;
    timestamp: string;
    dependencies: {
      database: 'connected' | 'connecting' | 'disconnected' | 'disconnecting';
      databaseConnected?: boolean;
      storageProvider?: string;
      geminiConfigured: boolean;
      mapsConfigured: boolean;
      firebaseConfigured: boolean;
    };
    features?: {
      authentication: boolean;
      lostAndFoundCrud: boolean;
      aiMatching: boolean;
      ownershipVerificationApi: boolean;
      notificationsApi: boolean;
      recoveryApi: boolean;
    };
  };
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    signal?: AbortSignal;
    requireAuth?: boolean;
  } = {}
): Promise<T> {
  const { method = 'GET', body, signal } = options;
  const headers: Record<string, string> = {
    Accept: 'application/json'
  };

  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) {
    requestBody = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: requestBody,
    signal
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const errorInfo = payload?.error;
    throw new ApiError(
      errorInfo?.message || `Request failed with HTTP ${response.status}`,
      response.status,
      errorInfo?.code || 'HTTP_ERROR',
      errorInfo?.details
    );
  }

  return (payload?.data ?? payload) as T;
}

export async function fetchApiHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal
  });

  if (!response.ok) {
    throw new ApiError(`Health check failed with HTTP ${response.status}`, response.status);
  }

  return (await response.json()) as HealthResponse;
}
