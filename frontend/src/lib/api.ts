import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message =
      err?.response?.data?.detail || err?.message || 'An unexpected error occurred';
    return Promise.reject(new Error(message));
  }
);

export const WS_HOST = import.meta.env.VITE_WS_HOST || 'localhost:8000';
export const getWsUrl = (jobId: string) => `ws://${WS_HOST}/ws/progress/${jobId}`;
