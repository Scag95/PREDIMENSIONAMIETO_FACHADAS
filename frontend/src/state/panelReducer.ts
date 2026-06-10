/**
 * Reducer del panel: gestiona el ciclo "borrador → confirmado".
 *
 * Idea: la UI siempre edita `state.draft`. El solver y el canvas leen
 * `state.active`. `state.dirty` indica si el draft diverge del active.
 * `COMMIT_PANEL` valida el draft y, si pasa, lo copia a active.
 * `REVERT_DRAFT` deshace los cambios del usuario copiando active → draft.
 *
 * Mantener toda la lógica de actualización aquí (no en componentes) nos
 * permite centralizar las invariantes (p.ej. puertas con y=0, ids únicos).
 */

import type { Opening, OpeningType, PanelState, SectionConfig, SectionElement } from '../types';
import { defaultSections } from '../lib/sections';
import { validatePanel, type ValidationResult } from '../lib/validation';

// ─────────────────────────────────────────────────────────────────────────────
// Estado inicial
// ─────────────────────────────────────────────────────────────────────────────

/** Estado por defecto: panel de 5 × 3 m, dos ventanas, C22. */
export function defaultPanelState(): PanelState {
  return {
    width: 5.0,
    height: 3.0,
    maxSpacing: 0.6,
    invertSpacing: false,
    openings: [
      { id: 'op-1', type: 'ventana', x: 1.2, y: 1.0, w: 1.2, h: 1.2 },
      { id: 'op-2', type: 'ventana', x: 3.2, y: 1.0, w: 1.0, h: 1.2 },
    ],
    sections: defaultSections(),
  };
}

export interface PanelDraftState {
  draft: PanelState;
  active: PanelState;
  validation: ValidationResult;
  /** True cuando `draft` !== `active` — útil para habilitar el botón "Generar". */
  dirty: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// Acciones
// ─────────────────────────────────────────────────────────────────────────────

export type PanelAction =
  | { type: 'SET_DRAFT_WIDTH'; value: number }
  | { type: 'SET_DRAFT_HEIGHT'; value: number }
  | { type: 'SET_DRAFT_MAX_SPACING'; value: number }
  | { type: 'TOGGLE_DRAFT_INVERT_SPACING' }
  | { type: 'SET_DRAFT_OPENING'; id: string; field: 'x' | 'y' | 'w' | 'h'; value: number }
  | { type: 'ADD_OPENING'; openingType: OpeningType }
  | { type: 'REMOVE_OPENING'; id: string }
  | { type: 'SET_DRAFT_SECTION'; element: SectionElement; patch: Partial<SectionConfig> }
  | { type: 'COMMIT_PANEL' }
  | { type: 'REVERT_DRAFT' }
  | { type: 'RESET' }
  | { type: 'SET_ACTIVE'; panel: PanelState };

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function arraysEqualByRef<T>(a: T[], b: T[]): boolean {
  return a === b;
}

function panelEquals(a: PanelState, b: PanelState): boolean {
  if (
    a.width !== b.width ||
    a.height !== b.height ||
    a.maxSpacing !== b.maxSpacing ||
    a.invertSpacing !== b.invertSpacing
  ) {
    return false;
  }
  if (a.openings !== b.openings) return false;
  if (a.sections !== b.sections) return false;
  return true;
}

function recalcDirty(draft: PanelState, active: PanelState): boolean {
  return !panelEquals(draft, active);
}

function withDirty(state: PanelDraftState, draft: PanelState): PanelDraftState {
  return {
    ...state,
    draft,
    dirty: recalcDirty(draft, state.active),
  };
}

let openingCounter = 100;
function nextOpeningId(): string {
  openingCounter += 1;
  return `op-${openingCounter}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Reducer
// ─────────────────────────────────────────────────────────────────────────────

export function panelReducer(state: PanelDraftState, action: PanelAction): PanelDraftState {
  switch (action.type) {
    case 'SET_DRAFT_WIDTH':
      return withDirty(state, { ...state.draft, width: action.value });

    case 'SET_DRAFT_HEIGHT':
      return withDirty(state, { ...state.draft, height: action.value });

    case 'SET_DRAFT_MAX_SPACING':
      return withDirty(state, { ...state.draft, maxSpacing: action.value });

    case 'TOGGLE_DRAFT_INVERT_SPACING':
      return withDirty(state, { ...state.draft, invertSpacing: !state.draft.invertSpacing });

    case 'SET_DRAFT_OPENING': {
      const openings = state.draft.openings.map<Opening>((op) => {
        if (op.id !== action.id) return op;
        // Invariante: las puertas siempre arrancan en y=0.
        if (op.type === 'puerta' && action.field === 'y') {
          return { ...op, y: 0 };
        }
        return { ...op, [action.field]: action.value };
      });
      return withDirty(state, { ...state.draft, openings });
    }

    case 'ADD_OPENING': {
      const newOpening: Opening = {
        id: nextOpeningId(),
        type: action.openingType,
        x: 0.5,
        y: action.openingType === 'ventana' ? 1.0 : 0.0,
        w: 1.0,
        h: action.openingType === 'ventana' ? 1.2 : 2.1,
      };
      return withDirty(state, {
        ...state.draft,
        openings: [...state.draft.openings, newOpening],
      });
    }

    case 'REMOVE_OPENING': {
      const openings = state.draft.openings.filter((op) => op.id !== action.id);
      if (arraysEqualByRef(openings, state.draft.openings)) return state;
      return withDirty(state, { ...state.draft, openings });
    }

    case 'SET_DRAFT_SECTION': {
      const sections = {
        ...state.draft.sections,
        [action.element]: { ...state.draft.sections[action.element], ...action.patch },
      };
      return withDirty(state, { ...state.draft, sections });
    }

    case 'COMMIT_PANEL': {
      const validation = validatePanel(state.draft);
      if (!validation.ok) {
        return { ...state, validation, dirty: true };
      }
      return {
        draft: state.draft,
        active: state.draft,
        validation,
        dirty: false,
      };
    }

    case 'REVERT_DRAFT':
      return {
        draft: state.active,
        active: state.active,
        validation: validatePanel(state.active),
        dirty: false,
      };

    case 'RESET': {
      const fresh = defaultPanelState();
      return {
        draft: fresh,
        active: fresh,
        validation: validatePanel(fresh),
        dirty: false,
      };
    }

    case 'SET_ACTIVE': {
      // Útil para tests y para cargar un panel desde otra fuente.
      return {
        draft: action.panel,
        active: action.panel,
        validation: validatePanel(action.panel),
        dirty: false,
      };
    }

    default: {
      // Exhaustividad
      const _exhaustive: never = action;
      void _exhaustive;
      return state;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Init
// ─────────────────────────────────────────────────────────────────────────────

export function initialPanelDraftState(): PanelDraftState {
  const fresh = defaultPanelState();
  return {
    draft: fresh,
    active: fresh,
    validation: validatePanel(fresh),
    dirty: false,
  };
}
