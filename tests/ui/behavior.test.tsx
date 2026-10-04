// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, cleanup, waitFor } from "@testing-library/react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { ScrollToTop } from "@/components/scroll-to-top";
import { ErrorBoundary } from "@/components/error-boundary";
import NotFound from "@/pages/not-found";
import { useAuth } from "@/lib/auth";
import { apiRequest, UNAUTHORIZED_EVENT } from "@/lib/queryClient";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.location.hash = "";
});

describe("ScrollToTop", () => {
  const setup = () => {
    const { hook, navigate } = memoryLocation({ path: "/a" });
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    render(
      <Router hook={hook}>
        <ScrollToTop />
      </Router>
    );
    scrollTo.mockClear(); // se ignora el scroll de la carga inicial
    return { navigate, scrollTo };
  };

  it("al navegar a otra pagina vuelve al inicio", () => {
    const { navigate, scrollTo } = setup();
    act(() => navigate("/b"));
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
  });

  it("con Atras/Adelante (popstate) respeta el scroll del navegador", () => {
    const { navigate, scrollTo } = setup();
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
      navigate("/b");
    });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("si la URL trae #ancla, va a ese elemento y no al inicio", async () => {
    const target = document.createElement("div");
    target.id = "retiro";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    const { navigate, scrollTo } = setup();
    window.location.hash = "#retiro";
    act(() => navigate("/casillero"));
    await waitFor(() => expect(target.scrollIntoView).toHaveBeenCalled());
    expect(scrollTo).not.toHaveBeenCalled();
    target.remove();
  });
});

describe("ErrorBoundary", () => {
  const Boom = () => {
    throw new Error("detalle-tecnico-secreto");
  };

  it("muestra un mensaje amable con salidas, sin filtrar el detalle tecnico", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Algo no salió como esperábamos");
    expect(alert.textContent).not.toContain("detalle-tecnico-secreto");
    expect(screen.getByRole("button", { name: "Recargar la página" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ir al inicio" })).toBeTruthy();
  });

  it("se recupera al cambiar de ruta (key distinta)", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = render(
      <ErrorBoundary key="/a">
        <Boom />
      </ErrorBoundary>
    );
    expect(screen.queryByRole("alert")).toBeTruthy();
    rerender(
      <ErrorBoundary key="/b">
        <p>pagina sana</p>
      </ErrorBoundary>
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("pagina sana")).toBeTruthy();
  });
});

describe("Pagina 404 consciente de la sesion", () => {
  const user = (isAdmin: boolean) =>
    ({ id: 1, tenantId: 1, firstName: "A", lastName: "B", email: "a@b.com", isAdmin, mailboxId: "#X", plan: "basic", memberSince: new Date(), phone: null }) as any;
  const view = () => render(<Router hook={memoryLocation({ path: "/no-existe" }).hook}><NotFound /></Router>);

  it("visitante: Volver al Inicio / Iniciar Sesión (ya no apunta a /tracking)", () => {
    useAuth.setState({ user: null, status: "anonymous", isAuthenticated: false });
    view();
    expect(screen.getByText("Volver al Inicio")).toBeTruthy();
    expect(screen.getByText("Iniciar Sesión")).toBeTruthy();
  });

  it("cliente: lo devuelve a SU area", () => {
    useAuth.setState({ user: user(false), status: "authenticated", isAuthenticated: true });
    view();
    expect(screen.getByText("Ir a Mis Pedidos")).toBeTruthy();
    expect(screen.getByText("Contacto")).toBeTruthy();
  });

  it("administrador: lo devuelve a su panel", () => {
    useAuth.setState({ user: user(true), status: "authenticated", isAuthenticated: true });
    view();
    expect(screen.getByText("Ir al Panel")).toBeTruthy();
  });
});

describe("Sesion expirada en plena navegacion", () => {
  beforeEach(() => {
    useAuth.setState({ user: { id: 1 } as any, status: "authenticated", isAuthenticated: true, expired: false });
  });

  it("el evento 401 cierra la sesion local y marca 'expired'", () => {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    const s = useAuth.getState();
    expect([s.user, s.status, s.isAuthenticated, s.expired]).toEqual([null, "anonymous", false, true]);
  });

  it("un 401 en un endpoint normal dispara el evento...", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 401 })));
    const listener = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, listener);
    await apiRequest("GET", "/api/packages/mine").catch(() => {});
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(UNAUTHORIZED_EVENT, listener);
    vi.unstubAllGlobals();
  });

  it("...pero un 401 al iniciar sesion (contrasena incorrecta) NO se toma como sesion perdida", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("mal", { status: 401 })));
    const listener = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, listener);
    await apiRequest("POST", "/api/auth/login", { email: "a@b.com", password: "x" }).catch(() => {});
    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener(UNAUTHORIZED_EVENT, listener);
    vi.unstubAllGlobals();
  });

  it("al volver a la pestana se revalida: un 401 cierra la sesion aunque los datos esten en cache", async () => {
    useAuth.setState({ lastCheck: 0 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 401 })));
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(useAuth.getState().expired).toBe(true));
    expect(useAuth.getState().status).toBe("anonymous");
    vi.unstubAllGlobals();
  });

  it("la revalidacion no molesta: sesion viva -> no pasa nada; y como maximo una cada 30 s", async () => {
    useAuth.setState({ lastCheck: 0 });
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await useAuth.getState().revalidate();
    await useAuth.getState().revalidate(); // dentro de los 30 s: se ignora
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useAuth.getState().status).toBe("authenticated");
    vi.unstubAllGlobals();
  });

  it("iniciar sesion de nuevo limpia el aviso", () => {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    expect(useAuth.getState().expired).toBe(true);
    useAuth.getState().login({ id: 2 } as any);
    expect(useAuth.getState().expired).toBe(false);
  });
});
