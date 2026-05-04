import axios from 'axios';

const TOKEN_KEY = 'bgtu_messenger_tokens_v1';

export function loadTokens() {
  try {
    // Per-tab session support: prefer sessionStorage, fallback to localStorage (legacy)
    const raw = sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
    if (!raw) return { accessToken: null, refreshToken: null };
    const parsed = JSON.parse(raw);
    return { accessToken: parsed.accessToken ?? null, refreshToken: parsed.refreshToken ?? null };
  } catch {
    return { accessToken: null, refreshToken: null };
  }
}

export function setTokens(tokens) {
  // Store in sessionStorage so different tabs can be logged in as different users.
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

export function clearTokens() {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
}

let tokensCache = loadTokens();

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE ?? '/api'
});

api.interceptors.request.use((config) => {
  if (!tokensCache.accessToken) return config;
  config.headers = config.headers || {};
  config.headers.Authorization = `Bearer ${tokensCache.accessToken}`;
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const status = error?.response?.status;
    const original = error?.config;

    if (status !== 401 || !original || original.__isRetry) throw error;
    if (!tokensCache.refreshToken) throw error;

    if (!refreshPromise) {
      refreshPromise = axios
        .post(`${api.defaults.baseURL}/auth/refresh`, { refreshToken: tokensCache.refreshToken })
        .then((r) => r.data)
        .finally(() => {
          refreshPromise = null;
        });
    }

    const data = await refreshPromise;
    tokensCache = { accessToken: data.accessToken, refreshToken: data.refreshToken };
    setTokens(tokensCache);

    original.__isRetry = true;
    original.headers = original.headers || {};
    original.headers.Authorization = `Bearer ${tokensCache.accessToken}`;
    return api.request(original);
  }
);

export function syncTokensFromStore({ accessToken, refreshToken }) {
  tokensCache = { accessToken, refreshToken };
}

