import { create } from 'zustand';
import type { User } from '@shared/schema';
import { queryClient } from './queryClient';

/** Usuario tal como lo entrega la API: nunca incluye el hash de contraseña. */
export type SessionUser = Omit<User, 'password'>;

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthState {
  user: SessionUser | null;
  /** 'loading' mientras se consulta /api/auth/me al abrir la app */
  status: AuthStatus;
  isAuthenticated: boolean;
  /** Pregunta al servidor quién es el usuario (la cookie HttpOnly es la única fuente de verdad). */
  init: () => Promise<void>;
  login: (user: SessionUser) => void;
  logout: () => Promise<void>;
}

const anonymous = { user: null, isAuthenticated: false, status: 'anonymous' as const };

export const useAuth = create<AuthState>()((set) => ({
  user: null,
  status: 'loading',
  isAuthenticated: false,

  init: async () => {
    // Restos de la versión anterior: el usuario y el token de admin ya no se guardan en el navegador.
    localStorage.removeItem('evac-auth');
    localStorage.removeItem('ADMIN_TOKEN');
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        const { user } = await res.json();
        set({ user, isAuthenticated: true, status: 'authenticated' });
      } else {
        set(anonymous);
      }
    } catch {
      set(anonymous);
    }
  },

  login: (user) => {
    queryClient.clear(); // nada del usuario anterior debe quedar en caché
    set({ user, isAuthenticated: true, status: 'authenticated' });
  },

  logout: async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } finally {
      queryClient.clear();
      set(anonymous);
    }
  },
}));
