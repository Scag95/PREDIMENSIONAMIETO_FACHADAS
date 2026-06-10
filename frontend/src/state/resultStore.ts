/**
 * Store singleton para el resultado del último cálculo + snapshot de los
 * inputs que lo generaron. Permite que la vista de resultados lea el
 * resultado calculado por la vista del editor sin tener que compartir
 * estado a través del router.
 *
 * Sigue el patrón de `useSyncExternalStore`: la store expone `subscribe`
 * y `getSnapshot` y el hook `useResultStore` se suscribe a los cambios
 * para que React re-renderice cuando algo cambia.
 *
 * El editor escribe el resultado al pulsar "Calcular" (paso 5+) y la
 * vista de resultados lo lee para pintar el hero, las cards y el checklist.
 */

import { useSyncExternalStore } from 'react';

import type {
  CalculationResult,
  LoadParams,
  PanelState,
  WindParams,
} from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Forma del estado guardado
// ─────────────────────────────────────────────────────────────────────────────

export interface StoredResult {
  result: CalculationResult;
  panelSnapshot: PanelState;
  wind: WindParams;
  loads: LoadParams;
  /** Epoch ms del momento del cálculo — útil para sellos "hace X min". */
  calculatedAt: number;
}

interface ResultStoreState {
  /** Última solución guardada. `null` hasta el primer Calcular. */
  current: StoredResult | null;
  /** Versión monotónica — se incrementa en cada set/clear, usada por el snapshot. */
  version: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Implementación del store
// ─────────────────────────────────────────────────────────────────────────────

const listeners = new Set<() => void>();

let state: ResultStoreState = { current: null, version: 0 };

function getSnapshot(): ResultStoreState {
  return state;
}

function notify(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setCurrent(payload: StoredResult): void {
  state = { current: payload, version: state.version + 1 };
  notify();
}

function clear(): void {
  state = { current: null, version: state.version + 1 };
  notify();
}

// ─────────────────────────────────────────────────────────────────────────────
// API pública
// ─────────────────────────────────────────────────────────────────────────────

export const resultStore = {
  getSnapshot,
  subscribe,
  setCurrent,
  clear,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Hook de React
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Hook para consumir un fragmento del store. El componente se re-renderiza
 * cuando el `version` cambia.
 *
 *   const result = useResultStore((s) => s.current);
 */
export function useResultStore<T>(selector: (s: ResultStoreState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(getSnapshot()),
    () => selector(getSnapshot()),
  );
}
