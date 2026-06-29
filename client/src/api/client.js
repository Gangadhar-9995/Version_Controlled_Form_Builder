import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true,
});

let accessToken = localStorage.getItem('formflow_access_token');
export function setAccessToken(token) {
  accessToken = token;
  if (token) localStorage.setItem('formflow_access_token', token);
  else localStorage.removeItem('formflow_access_token');
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshing;
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original?._retried &&
      !original?.url?.includes('/auth/refresh')
    ) {
      original._retried = true;
      refreshing ||= api.post('/auth/refresh').finally(() => {
        refreshing = null;
      });
      try {
        const response = await refreshing;
        setAccessToken(response.data.data.accessToken);
        return api(original);
      } catch {
        setAccessToken(null);
      }
    }
    return Promise.reject(error);
  },
);
