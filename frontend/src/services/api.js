const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const TOKEN_KEY = 'jwtToken';
const ROLE_KEY = 'jwtRole';
const USERNAME_KEY = 'jwtUsername';

export class ApiError extends Error {
  constructor(message, status, fieldErrors) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(USERNAME_KEY);
}

export async function apiRequest(method, path, body, options = {}) {
  const headers = {
    Accept: options.isBlob ? 'application/pdf, text/html, */*' : 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: method.toUpperCase(),
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 401 && !path.includes('/accounts/login')) {
    clearStoredSession();
    window.location.href = '/login';
    throw new ApiError('Session expired. Please sign in again.', 401);
  }

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    let fieldErrors;
    try {
      const data = await response.json();
      if (data?.fieldErrors && typeof data.fieldErrors === 'object' && Object.keys(data.fieldErrors).length > 0) {
        fieldErrors = data.fieldErrors;
        errorMessage = Object.values(data.fieldErrors).join('; ');
      } else if (data?.message) {
        errorMessage = data.message;
      } else if (data?.error) {
        errorMessage = data.error;
      }
    } catch {
      // ignore empty or non-JSON error body
    }
    throw new ApiError(errorMessage, response.status, fieldErrors);
  }

  if (options.isBlob) {
    return response.blob();
  }
  if (response.status === 204) {
    return undefined;
  }
  return response.json();
}
