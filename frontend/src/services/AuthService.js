import { apiRequest, clearStoredSession, getStoredToken } from './api.js';

const TOKEN_KEY = 'jwtToken';
const ROLE_KEY = 'jwtRole';
const USERNAME_KEY = 'jwtUsername';

const AuthService = {
  async login(username, password) {
    try {
      const data = await apiRequest('POST', '/accounts/login', {
        username: username.trim(),
        password,
      });
      if (!data?.token) {
        return { success: false, error: 'Authentication token missing from server response.' };
      }
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(ROLE_KEY, data.role);
      localStorage.setItem(USERNAME_KEY, data.username);
      return { success: true, session: data };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Login failed',
      };
    }
  },

  logout() {
    clearStoredSession();
  },

  getToken() {
    return getStoredToken();
  },

  getRole() {
    return localStorage.getItem(ROLE_KEY);
  },

  getUsername() {
    return localStorage.getItem(USERNAME_KEY);
  },

  isAuthenticated() {
    return Boolean(getStoredToken());
  },
};

export default AuthService;
