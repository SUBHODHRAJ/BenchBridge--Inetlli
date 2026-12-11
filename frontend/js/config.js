const DEV_PORTS = ['5173', '5500', '3000'];
const isLocalStaticDev = DEV_PORTS.includes(window.location.port);

export const API_BASE_URL = isLocalStaticDev
  ? `http://${window.location.hostname || 'localhost'}:8080/api`
  : '/api';

export const TOKEN_KEY = 'bb_token';
export const USER_KEY = 'bb_user';

export const ROLE_HOME_PAGES = {
  ADMIN: '/pages/rm-dashboard.html',
  RESOURCE_MANAGER: '/pages/rm-dashboard.html',
  PROJECT_MANAGER: '/pages/pm-dashboard.html',
  EMPLOYEE: '/pages/employee-profile.html',
};
