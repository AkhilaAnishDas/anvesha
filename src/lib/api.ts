const STORAGE_KEY = 'anvesha_auth_token';

function readStoredToken(): string | null {
  try {
    if (typeof window !== 'undefined') {
      return (
        window.localStorage.getItem(STORAGE_KEY) ||
        window.sessionStorage.getItem(STORAGE_KEY) ||
        null
      );
    }
  } catch {
    // Storage access may be blocked in strict privacy contexts
  }
  return null;
}

let memoryToken: string | null = readStoredToken();

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        window.localStorage.setItem(STORAGE_KEY, token);
        window.sessionStorage.setItem(STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    }
  } catch {
    // Non-fatal fallback to in-memory token
  }
}

export function getAuthToken(): string | null {
  if (!memoryToken) {
    memoryToken = readStoredToken();
  }
  return memoryToken;
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const activeToken = getAuthToken();
  if (activeToken) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers
  });

  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }

  if (!res.ok) {
    const errObj = data as { error?: string; message?: string };
    throw new Error(errObj.error || errObj.message || `Request failed (${res.status})`);
  }

  return data as T;
}
