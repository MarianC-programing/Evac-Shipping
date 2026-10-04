import { create } from 'zustand';
import type { User } from '@shared/schema';
import { queryClient, UNAUTHORIZED_EVENT } from './queryClient';

/** Usuario tal como lo entrega la API: nunca incluye el hash de contraseña. */
export type SessionUser = Omit<User, 'password'>;

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthState {
  user: SessionUser | null;
  /** 'loading' mientras se consulta /api/auth/me al abrir la app */
  status: AuthStatus;
  isAuthenticated: boolean;
  /** true si la sesion se perdio mientras el usuario navegaba (se muestra un aviso en /login) */
  expired: boolean;
  /** Marca de tiempo de la ultima revalidacion (limita la frecuencia) */
  lastCheck: number;
  /** Comprueba que la sesion siga viva (al volver a la pestaña). Si el servidor dice 401, se cierra la sesion local. */
  revalidate: () => Promise<void>;
  /** Pregunta al servidor quién es el usuario (la cookie HttpOnly es la única fuente de verdad). */
  init: () => Promise<void>;
  login: (user: SessionUser) => void;
  logout: () => Promise<void>;
}

/** Como maximo una comprobacion cada 30 s aunque la pestaña cambie de foco muchas veces */
const REVALIDATE_EVERY_MS = 30_000;

const anonymous = { user: null, isAuthenticated: false, status: 'anonymous' as const, expired: false };

export const useAuth = create<AuthState>()((set) => ({
  user: null,
  status: 'loading',
  isAuthenticated: false,
  expired: false,
  lastCheck: 0,

  init: async () => {
    // Restos de la versión anterior: el usuario y el token de admin ya no se guardan en el navegador.
    localStorage.removeItem('evac-auth');
    localStorage.removeItem('ADMIN_TOKEN');
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        const { user } = await res.json();
        set({ user, isAuthenticated: true, status: 'authenticated', expired: false });
      } else {
        set(anonymous);
      }
    } catch {
      set(anonymous);
    }
  },

  revalidate: async () => {
    const { status, lastCheck } = useAuth.getState();
    if (status !== 'authenticated' || Date.now() - lastCheck < REVALIDATE_EVERY_MS) return;
    useAuth.setState({ lastCheck: Date.now() });
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    } catch {
      /* sin red: no se concluye nada */
    }
  },

  login: (user) => {
    queryClient.clear(); // nada del usuario anterior debe quedar en caché
    set({ user, isAuthenticated: true, status: 'authenticated', expired: false });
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

// Si el servidor dice 401 en plena navegacion, la sesion ya no existe: se limpia el estado y las paginas
// protegidas (RequireAuth) redirigen a /login, donde se avisa al usuario.
if (typeof window !== 'undefined') {
  window.addEventListener(UNAUTHORIZED_EVENT, () => {
    if (useAuth.getState().status !== 'authenticated') return;
    queryClient.clear();
    useAuth.setState({ user: null, isAuthenticated: false, status: 'anonymous', expired: true });
  });

  // Una pestaña abierta durante horas puede tener la sesion vencida sin saberlo (los datos en cache no hacen peticiones):
  // al volver a ella se comprueba.
  const recheck = () => {
    if (document.visibilityState === 'visible') void useAuth.getState().revalidate();
  };
  document.addEventListener('visibilitychange', recheck);
  window.addEventListener('focus', recheck);
}
