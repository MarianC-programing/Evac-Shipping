import { QueryClient, QueryFunction } from "@tanstack/react-query";

/** Evento global: una peticion que requeria sesion devolvio 401 (la sesion expiro o se cerro en otro lado). */
export const UNAUTHORIZED_EVENT = "evac:unauthorized";

// Un 401 en estos endpoints es normal (credenciales incorrectas, visitante sin sesion): no es una sesion perdida
const AUTH_ENDPOINTS = ["/api/auth/login", "/api/auth/register", "/api/auth/me", "/api/auth/logout"];

function notifyIfSessionLost(res: Response, url: string) {
  if (res.status === 401 && typeof window !== "undefined" && !AUTH_ENDPOINTS.some((u) => url.startsWith(u))) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  notifyIfSessionLost(res, url);
  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const url = queryKey[0] as string;
    const res = await fetch(url, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    notifyIfSessionLost(res, url);
    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
