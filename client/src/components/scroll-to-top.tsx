import { useEffect, useRef } from 'react';
import { useLocation } from 'wouter';

/**
 * Al navegar a otra página (clic en un enlace) vuelve al inicio, como en un sitio tradicional.
 *  - Si la URL trae #ancla, se va a ese elemento en vez de al inicio.
 *  - Con los botones Atrás/Adelante NO se toca el scroll: se respeta el comportamiento del navegador.
 */
export function ScrollToTop() {
  const [location] = useLocation();
  const viaHistory = useRef(false);

  useEffect(() => {
    const mark = () => {
      viaHistory.current = true;
    };
    window.addEventListener('popstate', mark);
    return () => window.removeEventListener('popstate', mark);
  }, []);

  useEffect(() => {
    if (viaHistory.current) {
      viaHistory.current = false;
      return;
    }
    const { hash } = window.location;
    if (hash.length > 1) {
      requestAnimationFrame(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView());
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [location]);

  return null;
}
