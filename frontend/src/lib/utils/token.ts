const ACCESS_TOKEN_KEY = 'nexus_lms_access_token';
const REFRESH_TOKEN_KEY = 'nexus_lms_refresh_token';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/**
 * Decode JWT token to extract payload
 * Note: This only decodes, it doesn't verify the signature
 */
export function decodeJWT<T = unknown>(token: string): T {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        })
        .join(''),
    );
    return JSON.parse(jsonPayload) as T;
  } catch {
    throw new Error('Invalid token format');
  }
}

interface JwtPayload {
  sub: string; // user id
  email: string;
  role: 'admin' | 'instructor' | 'student';
  iat?: number;
  exp?: number;
}

/**
 * Extract user information from JWT access token
 */
export function getUserFromToken(token: string): {
  id: string;
  email: string;
  role: 'admin' | 'instructor' | 'student';
} {
  const payload = decodeJWT<JwtPayload>(token);
  return {
    id: payload.sub,
    email: payload.email,
    role: payload.role,
  };
}

export function hasTokens(): boolean {
  return !!(getAccessToken() && getRefreshToken());
}
