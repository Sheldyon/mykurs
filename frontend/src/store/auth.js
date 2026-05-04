import { create } from 'zustand';
import { api, setTokens, clearTokens, loadTokens } from '../lib/api.js';

export const useAuthStore = create((set, get) => ({
  user: null,
  bootstrapped: false,
  ...loadTokens(),

  async bootstrap() {
    const { accessToken } = get();
    if (!accessToken) {
      set({ bootstrapped: true });
      return;
    }
    try {
      const { data } = await api.get('/users/me');
      set({ user: data.user, bootstrapped: true });
    } catch {
      clearTokens();
      set({ user: null, accessToken: null, refreshToken: null, bootstrapped: true });
    }
  },

  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    set({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken });
    await get().bootstrap();
    return get().user;
  },

  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    set({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken });
    await get().bootstrap();
    return get().user;
  },

  async logout() {
    const { refreshToken } = get();
    if (refreshToken) {
      try {
        await api.post('/auth/logout', { refreshToken });
      } catch {
        // ignore
      }
    }
    clearTokens();
    set({ user: null, accessToken: null, refreshToken: null });
  }
}));

