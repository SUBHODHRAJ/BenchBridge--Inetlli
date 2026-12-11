import { api } from './api.js';
import { TOKEN_KEY, USER_KEY, ROLE_HOME_PAGES } from './config.js';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getCurrentUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function hasRole(...roles) {
  const user = getCurrentUser();
  return Boolean(user && roles.includes(user.role));
}

export function redirectToRoleHome(role) {
  window.location.href = ROLE_HOME_PAGES[role] || '/pages/rm-dashboard.html';
}

export async function login(email, password) {
  const data = await api.post('/auth/login', { email, password });
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data.user;
}

export async function register(email, password, fullName) {
  const data = await api.post('/auth/register', { email, password, fullName });
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data.user;
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.location.href = '/login.html';
}

export async function requireAuth(allowedRoles = null) {
  const token = getToken();
  if (!token) {
    window.location.href = '/login.html';
    return null;
  }
  try {
    const user = await api.get('/auth/me');
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      redirectToRoleHome(user.role);
      return null;
    }
    return user;
  } catch {
    logout();
    return null;
  }
}
