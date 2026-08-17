import axios from 'axios';

/** Retorna a URL base da API, permitindo override via localStorage (para Capacitor/Mobile) */
function getApiBaseUrl() {
  const saved = localStorage.getItem('api_url');
  if (saved) return saved;
  return import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
}

const api = axios.create({
  baseURL: getApiBaseUrl()
});

/** Permite que a página de Configurações atualize a URL em tempo real */
export function setApiBaseUrl(url) {
  localStorage.setItem('api_url', url);
  api.defaults.baseURL = url;
}

/** Retorna a URL base atual para exibição na UI */
export function getCurrentApiUrl() {
  return api.defaults.baseURL;
}

api.interceptors.request.use(config => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['Bypass-Tunnel-Reminder'] = 'true';
  return config;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  res => res,
  async err => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        }).catch(err => Promise.reject(err));
      }

      original._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('refresh_token');
      if (!refreshToken) {
        redirectToLogin();
        return Promise.reject(err);
      }

      try {
        const { data } = await axios.post(`${api.defaults.baseURL}/auth/refresh`, { refresh_token: refreshToken });
        localStorage.setItem('access_token', data.access_token);
        original.headers.Authorization = `Bearer ${data.access_token}`;
        processQueue(null, data.access_token);
        return api(original);
      } catch (refreshError) {
        processQueue(refreshError, null);
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(err);
  }
);

function redirectToLogin() {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user');
  window.location.hash = '#/login';
}

export default api;
