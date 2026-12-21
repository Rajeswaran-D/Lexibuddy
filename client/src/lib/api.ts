export const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:3001';

let authTokenGetter: () => string | null = () => null;
let onUnauthorizedHandler: () => void = () => {};

export function configureApiAuth(getToken: () => string | null, onUnauthorized: () => void) {
  authTokenGetter = getToken;
  onUnauthorizedHandler = onUnauthorized;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = authTokenGetter();
  const headers = new Headers(init.headers || {});

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const response = await fetch(url, { ...init, headers });

  if (response.status === 401 && token && !path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/register')) {
    onUnauthorizedHandler();
  }

  return response;
}

export async function readJsonSafe(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Server returned a non-JSON response (HTTP ${response.status}).`);
  }
}
