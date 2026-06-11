/**
 * Store singleton para el resultado del último cálculo + draft actual
 * del editor. Permite que la vista de resultados lea el resultado
 * calculado por la vista del editor sin tener que compartir estado a
 * través del router, y detecta cuándo el editor ha cambiado algo
 * después de calcular (isStale = "Resultado obsoleto").
 *
 * Sigue el patrón de `useSyncExternalStore`: la store expone `subscribe`
 * y `getSnapshot` y el hook `useResultStore` se suscribe a los cambios
 * para que React re-renderice cuando algo cambia.
 *
 * Estado:
 *   - `current`    : el último `StoredResult` calculado.
 *   - `currentDraft`: la última snapshot del editor (panel, wind, loads).
 *
 * `isStale()` compara la snapshot del editor contra la del cálculo. Si
 * difieren, devuelve `true` y la UI muestra el sello "Resultado obsoleto"
 * + CTA "Recalcular".
 */

import { useSyncExternalStore } from 'react';

import type {
  CalculationResult,
  LoadParams,
  Opening,
  PanelState,
  SectionConfig,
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

/** Draft del editor que se publica en el store para detectar cambios. */
export interface EditorDraft {
  panel: PanelState;
  wind: WindParams;
  loads: LoadParams;
}

interface ResultStoreState {
  /** Última solución guardada. `null` hasta el primer Calcular. */
  current: StoredResult | null;
  /** Snapshot del estado del editor — se actualiza en cada cambio. */
  currentDraft: EditorDraft | null;
  /** Versión monotónica — se incrementa en cada set/clear, usada por el snapshot. */
  version: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Implementación del store
// ─────────────────────────────────────────────────────────────────────────────

const listeners = new Set<() => void>();

let state: ResultStoreState = {
  current: null,
  currentDraft: null,
  version: 0,
};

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
  const draft: EditorDraft = {
    panel: payload.panelSnapshot,
    wind: payload.wind,
    loads: payload.loads,
  };
  state = {
    current: payload,
    currentDraft: draft, // el editor está en el mismo estado al guardar
    version: state.version + 1,
  };
  notify();
}

function setCurrentDraft(draft: EditorDraft): void {
  // No incrementamos version si nada cambió — evita re-renders en cada
  // keystroke. La comparación la hace isStale() bajo demanda.
  if (state.currentDraft && draftsEqual(state.currentDraft, draft)) {
    return;
  }
  state = {
    ...state,
    currentDraft: draft,
    version: state.version + 1,
  };
  notify();
}

function clear(): void {
  state = { current: null, currentDraft: null, version: state.version + 1 };
  notify();
}

// ─────────────────────────────────────────────────────────────────────────────
// isStale — comparación profunda del editor contra el último cálculo
// ─────────────────────────────────────────────────────────────────────────────

function sectionsEqual(a: PanelState['sections'], b: PanelState['sections']): boolean {
  const keys = Object.keys(a) as (keyof PanelState['sections'])[];
  for (const k of keys) {
    if (!sectionEqual(a[k], b[k])) return false;
  }
  return true;
}

function sectionEqual(a: SectionConfig, b: SectionConfig): boolean {
  return (
    a.b === b.b &&
    a.h === b.h &&
    a.material === b.material &&
    Boolean(a.isDouble) === Boolean(b.isDouble)
  );
}

function openingsEqual(a: Opening[], b: Opening[]): boolean {
  if (a.length !== b.length) return false;
  // Comparamos en orden — el editor reordena al añadir/eliminar, así que
  // una lista de igual longitud y misma secuencia ⇒ mismo estado.
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.type !== y.type ||
      x.x !== y.x ||
      x.y !== y.y ||
      x.w !== y.w ||
      x.h !== y.h
    ) {
      return false;
    }
  }
  return true;
}

function panelEqual(a: PanelState, b: PanelState): boolean {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.maxSpacing === b.maxSpacing &&
    a.invertSpacing === b.invertSpacing &&
    openingsEqual(a.openings, b.openings) &&
    sectionsEqual(a.sections, b.sections)
  );
}

function windEqual(a: WindParams, b: WindParams): boolean {
  return (
    a.zone === b.zone &&
    a.terrain === b.terrain &&
    a.cp === b.cp &&
    a.facadeZone === b.facadeZone &&
    a.returnPeriod === b.returnPeriod &&
    a.buildingHeight === b.buildingHeight
  );
}

function loadsEqual(a: LoadParams, b: LoadParams): boolean {
  return (
    a.additionalDeadLoad === b.additionalDeadLoad &&
    a.horizontalLiveLoad === b.horizontalLiveLoad &&
    a.serviceClass === b.serviceClass
  );
}

function draftsEqual(a: EditorDraft, b: EditorDraft): boolean {
  return (
    panelEqual(a.panel, b.panel) &&
    windEqual(a.wind, b.wind) &&
    loadsEqual(a.loads, b.loads)
  );
}

/**
 * Devuelve `true` si el editor tiene cambios que aún no se han
 * calculado. `false` también cuando no hay resultado previo.
 */
function isStale(): boolean {
  if (!state.current || !state.currentDraft) return false;
  const lastCalculated: EditorDraft = {
    panel: state.current.panelSnapshot,
    wind: state.current.wind,
    loads: state.current.loads,
  };
  return !draftsEqual(lastCalculated, state.currentDraft);
}

// ─────────────────────────────────────────────────────────────────────────────
// API pública
// ─────────────────────────────────────────────────────────────────────────────

export const resultStore = {
  getSnapshot,
  subscribe,
  setCurrent,
  setCurrentDraft,
  clear,
  isStale,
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
