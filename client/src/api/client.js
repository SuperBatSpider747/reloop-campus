import axios from 'axios';

const TOKEN_KEY = 'reloop_jwt';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && onUnauthorized && !err.config?.url?.includes('/auth/login')) {
      onUnauthorized();
    }
    return Promise.reject(err);
  },
);

export function apiError(err, fallback = 'Something went sideways — try again') {
  const data = err?.response?.data;
  if (data?.error?.details?.length) {
    return `${data.error.message}: ${data.error.details[0].message}`;
  }
  return data?.error?.message || err?.message || fallback;
}
