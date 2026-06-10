/**
 * Navegación por hash — helper minimal para mover entre vistas del
 * refactor (`#editor-v2` ↔ `#results`) sin instalar un router externo.
 *
 * Usamos `window.location.hash` directamente. El componente `Root` en
 * `main.tsx` escucha el evento `hashchange` y re-renderiza la vista.
 */

export function navigate(hash: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.hash === hash) return;
  window.location.hash = hash;
}

export function currentHash(): string {
  if (typeof window === 'undefined') return '';
  return window.location.hash;
}
