import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'eventify_token';

const baseURL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore storage access errors in non-browser contexts
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('eventify:unauthorized'));
    }

    const apiPayload = error?.response?.data;
    const isProxyGatewayError = [502, 503, 504].includes(status) && !apiPayload?.message;
    const message = isProxyGatewayError
      ? `Cannot reach Eventify backend API (HTTP ${status}). Verify the backend server is running on port 5001 and MongoDB is connected.`
      : apiPayload?.message ||
        error?.message ||
        'Unable to communicate with the Eventify server.';

    const enrichedError = new Error(message);
    enrichedError.status = status || 500;
    enrichedError.errors = apiPayload?.errors || null;
    enrichedError.payload = apiPayload || null;
    return Promise.reject(enrichedError);
  }
);

export function unwrapResponse(response) {
  return response?.data?.data ?? response?.data ?? null;
}

export default apiClient;
