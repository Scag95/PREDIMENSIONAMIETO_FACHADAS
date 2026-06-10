/**
 * Hook de UI sobre `panelReducer`.
 *
 * Aporta:
 * - Acciones agrupadas por dominio (dimensiones, huecos, secciones, ciclo).
 * - Selectores útiles para componentes (`isValid`, `firstError`, `hasOpenings`).
 * - Una acción `commit()` que aplica el draft al active si pasa validación.
 *
 * Los componentes consumen este hook en lugar de hacer 8 `useState` por panel.
 */

import { useCallback, useMemo, useReducer } from 'react';

import type {
  OpeningType,
  PanelState,
  SectionConfig,
  SectionElement,
} from '../types';
import {
  initialPanelDraftState,
  panelReducer,
  type PanelAction,
  type PanelDraftState,
} from '../state/panelReducer';

export interface UsePanelDraft {
  // Estado
  draft: PanelState;
  active: PanelState;
  dirty: boolean;
  isValid: boolean;
  firstError: string | null;

  // Acciones — dimensiones
  setWidth: (value: number) => void;
  setHeight: (value: number) => void;
  setMaxSpacing: (value: number) => void;
  toggleInvertSpacing: () => void;

  // Acciones — huecos
  addOpening: (type: OpeningType) => void;
  removeOpening: (id: string) => void;
  setOpeningField: (id: string, field: 'x' | 'y' | 'w' | 'h', value: number) => void;

  // Acciones — secciones
  setSection: (element: SectionElement, patch: Partial<SectionConfig>) => void;
  setSections: (sections: PanelState['sections']) => void;

  // Acciones — ciclo
  commit: () => boolean;
  revert: () => void;
  reset: () => void;
  setActive: (panel: PanelState) => void;

  // Selectores
  hasOpenings: boolean;
  openingCount: number;
  isOpening: (id: string) => boolean;
}

export function usePanelDraft(): UsePanelDraft {
  const [state, dispatch] = useReducer(panelReducer, undefined, initialPanelDraftState);

  const setWidth = useCallback(
    (value: number) => dispatch({ type: 'SET_DRAFT_WIDTH', value }),
    [],
  );
  const setHeight = useCallback(
    (value: number) => dispatch({ type: 'SET_DRAFT_HEIGHT', value }),
    [],
  );
  const setMaxSpacing = useCallback(
    (value: number) => dispatch({ type: 'SET_DRAFT_MAX_SPACING', value }),
    [],
  );
  const toggleInvertSpacing = useCallback(
    () => dispatch({ type: 'TOGGLE_DRAFT_INVERT_SPACING' }),
    [],
  );

  const addOpening = useCallback(
    (type: OpeningType) => dispatch({ type: 'ADD_OPENING', openingType: type }),
    [],
  );
  const removeOpening = useCallback(
    (id: string) => dispatch({ type: 'REMOVE_OPENING', id }),
    [],
  );
  const setOpeningField = useCallback<UsePanelDraft['setOpeningField']>(
    (id, field, value) => dispatch({ type: 'SET_DRAFT_OPENING', id, field, value }),
    [],
  );

  const setSection = useCallback<UsePanelDraft['setSection']>(
    (element, patch) => dispatch({ type: 'SET_DRAFT_SECTION', element, patch }),
    [],
  );
  const setSections = useCallback<UsePanelDraft['setSections']>(
    (sections) => {
      // Aplicamos todas las secciones en una sola pasada: dispatch de un set de
      // parches encadenados no es atómico, así que reescribimos desde active
      // con `SET_ACTIVE` y luego dejaremos que el siguiente ciclo de draft
      // lo recupere. Para los consumidores actuales (catálogo) no aplica.
      dispatch({ type: 'SET_ACTIVE', panel: { ...state.active, sections } });
    },
    [state.active],
  );

  const commit = useCallback<UsePanelDraft['commit']>(() => {
    if (!state.validation.ok) {
      dispatch({ type: 'COMMIT_PANEL' }); // actualiza validation en state
      return false;
    }
    dispatch({ type: 'COMMIT_PANEL' });
    return true;
  }, [state.validation.ok]);

  const revert = useCallback(() => dispatch({ type: 'REVERT_DRAFT' }), []);
  const reset = useCallback(() => dispatch({ type: 'RESET' }), []);
  const setActive = useCallback(
    (panel: PanelState) => dispatch({ type: 'SET_ACTIVE', panel }),
    [],
  );

  const isOpening = useCallback(
    (id: string) => state.draft.openings.some((op) => op.id === id),
    [state.draft.openings],
  );

  return useMemo<UsePanelDraft>(
    () => ({
      draft: state.draft,
      active: state.active,
      dirty: state.dirty,
      isValid: state.validation.ok,
      firstError: state.validation.firstMessage,

      setWidth,
      setHeight,
      setMaxSpacing,
      toggleInvertSpacing,

      addOpening,
      removeOpening,
      setOpeningField,

      setSection,
      setSections,

      commit,
      revert,
      reset,
      setActive,

      hasOpenings: state.draft.openings.length > 0,
      openingCount: state.draft.openings.length,
      isOpening,
    }),
    [
      state,
      setWidth,
      setHeight,
      setMaxSpacing,
      toggleInvertSpacing,
      addOpening,
      removeOpening,
      setOpeningField,
      setSection,
      setSections,
      commit,
      revert,
      reset,
      setActive,
      isOpening,
    ],
  );
}

// Re-export del tipo de acción por si algún consumidor externo lo necesita.
export type { PanelAction, PanelDraftState };
