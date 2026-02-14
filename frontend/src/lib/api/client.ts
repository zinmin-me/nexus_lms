import { API_BASE_URL } from './api';
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from '../utils/token';
import { refreshToken as refreshTokenApi } from './auth';

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const accessToken = getAccessToken();
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  // Don't set Content-Type for FormData (browser will set it with boundary)
  if (options.body instanceof FormData) {
    delete headers['Content-Type'];
  }

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  let res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  // Handle 401 Unauthorized - try to refresh token
  if (res.status === 401) {
    const refreshTokenValue = getRefreshToken();
    
    if (refreshTokenValue && accessToken) {
      try {
        const refreshResponse = await refreshTokenApi(refreshTokenValue);
        setTokens(refreshResponse.accessToken, refreshResponse.refreshToken || refreshTokenValue);

        // Retry original request with new access token
        const retryHeaders: Record<string, string> = {
          ...headers,
          'Authorization': `Bearer ${refreshResponse.accessToken}`,
        };
        
        // Don't set Content-Type for FormData
        if (options.body instanceof FormData) {
          delete retryHeaders['Content-Type'];
        }
        
        res = await fetch(`${API_BASE_URL}${path}`, {
          ...options,
          headers: retryHeaders,
        });

        // If retry still returns 401, token refresh didn't help - redirect to login
        if (res.status === 401) {
          clearTokens();
          if (typeof window !== 'undefined') {
            window.location.href = '/login';
          }
          throw new Error('Session expired. Please login again.');
        }
      } catch (err) {
        // Refresh failed, clear tokens and redirect to login
        clearTokens();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        throw new Error('Session expired. Please login again.');
      }
    } else {
      // No refresh token available
      clearTokens();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      throw new Error('Authentication required. Please login again.');
    }
  }

  if (!res.ok) {
    const text = await res.text();
    let message = `Request failed with status ${res.status}`;
    try {
      const json = text ? JSON.parse(text) : {};
      message = json.message || json.error || message;
    } catch {
      if (text && text.length < 200) message = text;
    }
    throw new Error(message);
  }

  const text = await res.text();
  if (!text || text.trim() === '') {
    return null as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Invalid JSON response from server');
  }
}

export function get<T>(path: string, options?: RequestInit): Promise<T> {
  return request<T>(path, { ...options, method: 'GET' });
}

export function post<TResponse, TBody>(
  path: string,
  body: TBody,
  options?: RequestInit,
): Promise<TResponse> {
  // Don't stringify FormData - let the browser handle it
  const bodyToSend = body instanceof FormData ? body : JSON.stringify(body);
  return request<TResponse>(path, {
    ...options,
    method: 'POST',
    body: bodyToSend,
  });
}

export function put<TResponse, TBody>(
  path: string,
  body: TBody,
  options?: RequestInit,
): Promise<TResponse> {
  return request<TResponse>(path, {
    ...options,
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export function patch<TResponse, TBody>(
  path: string,
  body: TBody,
  options?: RequestInit,
): Promise<TResponse> {
  return request<TResponse>(path, {
    ...options,
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function del<T>(path: string, options?: RequestInit): Promise<T> {
  return request<T>(path, { ...options, method: 'DELETE' });
}
