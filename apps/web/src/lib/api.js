import axios from "axios";
import SERVER_URL from "../environment";

// SERVER_URL already honours VITE_API_URL, which is a bare origin.
const API_BASE_URL = `${SERVER_URL}/api/v1/users`;

export const api = axios.create({
  baseURL: API_BASE_URL,
});

// Same auth and refresh handling for the rest of the API (/api/v1/livekit, /api/v1/rooms).
export const rootApi = axios.create({
  baseURL: `${SERVER_URL}/api/v1`,
});

let refreshPromise = null;

export const getRefreshPromise = () => refreshPromise;
export const resetRefreshPromise = () => {
  refreshPromise = null;
};

const storedAccessToken = () => localStorage.getItem("accessToken") || localStorage.getItem("token");

const clearSession = () => {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
};

/** Exchanges the refresh token for a new pair. Concurrent callers share one request. */
export const refreshSession = () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const storedRefreshToken = localStorage.getItem("refreshToken");
      if (!storedRefreshToken) {
        throw new Error("No refresh token available");
      }
      const res = await axios.post(`${SERVER_URL}/api/v1/users/refresh`, {
        refreshToken: storedRefreshToken,
      });
      const { accessToken: newAccess, refreshToken: newRefresh } = res.data;
      localStorage.setItem("accessToken", newAccess);
      localStorage.setItem("token", newAccess);
      if (newRefresh) {
        localStorage.setItem("refreshToken", newRefresh);
      }
      return { accessToken: newAccess, refreshToken: newRefresh };
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

const SKIP_REFRESH = ["/login", "/register", "/verify-email", "/resend-verification", "/refresh", "/logout"];

const attachAuth = (instance) => {
  // Request interceptor injecting Authorization: Bearer <accessToken>
  instance.interceptors.request.use((config) => {
    const activeToken = storedAccessToken();
    if (activeToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${activeToken}`;
    }
    return config;
  });

  // Response interceptor: on 401, refresh once and retry
  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;
      if (!error.response || error.response.status !== 401 || !originalRequest || originalRequest._retry) {
        return Promise.reject(error);
      }

      const url = originalRequest.url || "";
      if (SKIP_REFRESH.some((path) => url.includes(path))) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        const { accessToken: newAccessToken } = await refreshSession();
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return instance(originalRequest);
      } catch (refreshErr) {
        clearSession();
        if (typeof window !== "undefined" && window.location.pathname !== "/login" && window.location.pathname !== "/auth") {
          window.location.href = "/login";
        }
        return Promise.reject(refreshErr);
      }
    }
  );
};

attachAuth(api);
attachAuth(rootApi);

/**
 * A usable access token, refreshed first when it has expired or is about to.
 * Null for guests, or when the session cannot be refreshed.
 */
export const freshAccessToken = async () => {
  const token = storedAccessToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (!payload.exp || payload.exp * 1000 - Date.now() > 30_000) return token;
  } catch (_) {
    return token;
  }
  try {
    return (await refreshSession()).accessToken;
  } catch (_) {
    clearSession();
    return null;
  }
};

// Typed helpers: api.get, api.post, api.put, api.delete
api.getHelper = (url, config) => api.get(url, config);
api.postHelper = (url, data, config) => api.post(url, data, config);
api.putHelper = (url, data, config) => api.put(url, data, config);
api.deleteHelper = (url, config) => api.delete(url, config);

export default api;
