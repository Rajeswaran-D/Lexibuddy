import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiFetch, readJsonSafe, configureApiAuth } from '../lib/api';
import { useNotesStore } from './useNotesStore';
import { useChatStore } from './useChatStore';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  createdAt?: number;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isCheckingSession: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  checkSession: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isCheckingSession: false,

      login: async (email, password) => {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        const data = await readJsonSafe(res);
        if (!res.ok) {
          throw new Error(data.error || 'Failed to sign in.');
        }

        set({ token: data.token, user: data.user });
        useNotesStore.getState().reset();
        useChatStore.getState().clearHistory();
        await useNotesStore.getState().migrateLegacyNotes();
        await useNotesStore.getState().loadNotes();
      },

      register: async (name, email, password) => {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password }),
        });
        const data = await readJsonSafe(res);
        if (!res.ok) {
          throw new Error(data.error || 'Failed to create account.');
        }

        set({ token: data.token, user: data.user });
        useNotesStore.getState().reset();
        useChatStore.getState().clearHistory();
        await useNotesStore.getState().migrateLegacyNotes();
        await useNotesStore.getState().loadNotes();
      },

      logout: () => {
        set({ token: null, user: null });
        useNotesStore.getState().reset();
        useChatStore.getState().clearHistory();
      },

      checkSession: async () => {
        const { token } = get();
        if (!token) return false;

        set({ isCheckingSession: true });
        try {
          const res = await apiFetch('/api/auth/me');
          if (!res.ok) {
            get().logout();
            return false;
          }
          const data = await readJsonSafe(res);
          set({ user: data.user });
          await useNotesStore.getState().migrateLegacyNotes();
          return true;
        } catch {
          // Preserve token on transient network outage
          return Boolean(get().user);
        } finally {
          set({ isCheckingSession: false });
        }
      },
    }),
    {
      name: 'lexilens-auth',
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
);

configureApiAuth(
  () => useAuthStore.getState().token,
  () => useAuthStore.getState().logout()
);
