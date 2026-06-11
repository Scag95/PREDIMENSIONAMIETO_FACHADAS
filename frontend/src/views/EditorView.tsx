/**
 * EditorView — vista principal del editor del Predimensionador.
 *
 * Compone:
 *  - Topbar con marca, nombre del proyecto, estado y botón Calcular.
 *  - Sidebar de 340px (EditorPanel) con las 4 secciones del formulario.
 *  - Área central (CanvasArea) con la vista previa del panel.
 *
 * Esta vista usa el hook `usePanelDraft` para el estado del panel y
 * mantiene en local el estado de viento/cargas. El botón Calcular:
 *  1. Hace commit del draft (panel.dirty → false).
 *  2. Llama a `solveFacade` (backend real con fallback al mock).
 *  3. Guarda el resultado en `resultStore` (compartido con ResultsView).
 *  4. Navega a `#results`.
 *
 * En cada render, publica el estado actual del editor en el store vía
 * `resultStore.setCurrentDraft(...)` para que `ResultsView` pueda
 * detectar si la vista está obsoleta (panel editado tras el último
 * Calcular).
 *
 * "Volver al diseño" desde la vista de resultados conserva los valores
 * porque el draft del editor y el active son los mismos que dejaron el
 * último Calcular. Si el usuario edita y no recalcula, sigue viendo el
 * panel — y al ir a `#results` ve el último cálculo guardado con un
 * sello "Resultado obsoleto".
 */

import { useEffect, useMemo, useState } from 'react';

import { Topbar } from '../components/topbar';
import {
  EditorPanel,
  CanvasArea,
  AdvancedDrawer,
  type AdvancedTab,
} from '../components/editor';
import type { WindLoadsState } from '../components/editor';
import { ResizableDivider } from '../components/ui';
import {
  EDITOR_PANEL_DEFAULT_WIDTH,
  EDITOR_PANEL_MAX_WIDTH,
  EDITOR_PANEL_MIN_WIDTH,
  EDITOR_PANEL_SNAP,
} from '../components/editor/EditorPanel';
import { usePanelDraft } from '../hooks/usePanelDraft';
import {
  DEFAULT_ADDITIONAL_DEAD_LOAD_KGM2,
  DEFAULT_BUILDING_HEIGHT_M,
  DEFAULT_CP,
  DEFAULT_FACADE_ZONE,
  DEFAULT_RETURN_PERIOD,
  DEFAULT_TERRAIN,
  DEFAULT_WIND_ZONE,
  CP_BY_FACADE_ZONE,
  FIXED_SERVICE_CLASS,
} from '../lib/wind';
import { solveFacade, SOLVER_BASE_URL } from '../lib/api';
import { resultStore } from '../state/resultStore';
import { navigate } from '../lib/nav';
import type { LoadParams, WindParams } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Persistencia UI (ancho del sidebar + estado del cajón de avanzados)
// ─────────────────────────────────────────────────────────────────────────────

const STORAGE_SIDEBAR_WIDTH = 'lignumtech.editor.sidebar.width';
const STORAGE_ADVANCED_OPEN = 'lignumtech.editor.advanced.open';
const STORAGE_ADVANCED_TAB = 'lignumtech.editor.advanced.tab';

function loadSidebarWidth(): number {
  if (typeof window === 'undefined') return EDITOR_PANEL_DEFAULT_WIDTH;
  try {
    const raw = window.localStorage.getItem(STORAGE_SIDEBAR_WIDTH);
    if (raw === null) return EDITOR_PANEL_DEFAULT_WIDTH;
    const n = Number.parseInt(raw, 10);
    if (!Number.isFinite(n)) return EDITOR_PANEL_DEFAULT_WIDTH;
    return Math.max(
      EDITOR_PANEL_MIN_WIDTH,
      Math.min(EDITOR_PANEL_MAX_WIDTH, n),
    );
  } catch {
    return EDITOR_PANEL_DEFAULT_WIDTH;
  }
}

function loadAdvancedOpen(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_ADVANCED_OPEN) === '1';
  } catch {
    return false;
  }
}

function loadAdvancedTab(): AdvancedTab {
  if (typeof window === 'undefined') return 'material';
  try {
    const raw = window.localStorage.getItem(STORAGE_ADVANCED_TAB);
    return raw === 'wind' ? 'wind' : 'material';
  } catch {
    return 'material';
  }
}

export function EditorView() {
  const panel = usePanelDraft();
  const [projectName, setProjectName] = useState('Panel sin nombre');
  const [buildingHeight, setBuildingHeight] = useState(DEFAULT_BUILDING_HEIGHT_M);
  const [windLoads, setWindLoads] = useState<WindLoadsState>({
    zone: DEFAULT_WIND_ZONE,
    terrain: DEFAULT_TERRAIN,
    cp: DEFAULT_CP,
    facadeZone: DEFAULT_FACADE_ZONE,
    returnPeriod: DEFAULT_RETURN_PERIOD,
    additionalDeadLoad: DEFAULT_ADDITIONAL_DEAD_LOAD_KGM2,
  });
  const [isCalculating, setIsCalculating] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Estado UI: ancho del sidebar y cajón de opciones avanzadas.
  // Ambos se persisten en localStorage para sobrevivir recargas.
  const [sidebarWidth, setSidebarWidth] = useState<number>(loadSidebarWidth);
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(loadAdvancedOpen);
  const [advancedTab, setAdvancedTab] = useState<AdvancedTab>(loadAdvancedTab);

  function patchWindLoads(patch: Partial<WindLoadsState>) {
    setWindLoads((prev) => ({ ...prev, ...patch }));
  }

  function toggleAdvanced() {
    setAdvancedOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_ADVANCED_OPEN, next ? '1' : '0');
      } catch {
        // ignorar
      }
      return next;
    });
  }

  function closeAdvanced() {
    setAdvancedOpen(false);
    try {
      window.localStorage.setItem(STORAGE_ADVANCED_OPEN, '0');
    } catch {
      // ignorar
    }
  }

  function changeAdvancedTab(tab: AdvancedTab) {
    setAdvancedTab(tab);
    try {
      window.localStorage.setItem(STORAGE_ADVANCED_TAB, tab);
    } catch {
      // ignorar
    }
  }

  // Publicamos el draft del editor en el store compartido en cada cambio
  // — así la vista de resultados puede detectar si quedó obsoleto.
  useEffect(() => {
    const wind: WindParams = {
      zone: windLoads.zone,
      terrain: windLoads.terrain,
      cp: windLoads.cp,
      facadeZone: windLoads.facadeZone,
      returnPeriod: windLoads.returnPeriod,
      buildingHeight,
    };
    const loads: LoadParams = {
      additionalDeadLoad: windLoads.additionalDeadLoad,
      horizontalLiveLoad: 0,
      serviceClass: FIXED_SERVICE_CLASS,
    };
    resultStore.setCurrentDraft({
      panel: panel.draft,
      wind,
      loads,
    });
  }, [panel.draft, windLoads, buildingHeight]);

  const status: 'draft' | 'modified' | 'ok' | 'warn' | 'bad' = useMemo(() => {
    if (!hasCalculated) return 'draft';
    if (panel.dirty) return 'modified';
    return 'ok';
  }, [hasCalculated, panel.dirty]);

  async function handleCalculate() {
    if (isCalculating) return;
    if (!panel.isValid) return;
    setErrorMsg(null);
    setIsCalculating(true);
    try {
      // 1) Commit del draft al active.
      panel.commit();
      // 2) Construimos los inputs del solver.
      const wind: WindParams = {
        zone: windLoads.zone,
        terrain: windLoads.terrain,
        cp: windLoads.cp,
        facadeZone: windLoads.facadeZone,
        returnPeriod: windLoads.returnPeriod,
        buildingHeight,
      };
      const loads: LoadParams = {
        additionalDeadLoad: windLoads.additionalDeadLoad,
        horizontalLiveLoad: 0,
        serviceClass: FIXED_SERVICE_CLASS,
      };
      // 3) Solver (backend real con fallback al mock si está caído).
      const { result, fromBackend, endpoint } = await solveFacade({
        panel: panel.active,
        wind,
        loads,
      });
      // 4) Persistimos en el store compartido.
      resultStore.setCurrent({
        result,
        panelSnapshot: panel.active,
        wind,
        loads,
        calculatedAt: Date.now(),
      });
      setHasCalculated(true);
      if (!fromBackend) {
        setErrorMsg(
          `Backend no disponible en ${endpoint}. Se ha usado el solver local (valores orientativos).`,
        );
      }
      // 5) Navegamos a la vista de resultados.
      navigate('#results');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error desconocido al calcular';
      setErrorMsg(`No se pudo calcular: ${msg}`);
    } finally {
      // Damos un pequeño margen para que se vea el spinner en el editor
      // antes de cambiar de vista (evita parpadeo feo).
      await new Promise((r) => setTimeout(r, 350));
      setIsCalculating(false);
    }
  }

  function handleReset() {
    if (isCalculating) return;
    panel.reset();
    setProjectName('Panel sin nombre');
    setBuildingHeight(DEFAULT_BUILDING_HEIGHT_M);
    setWindLoads({
      zone: DEFAULT_WIND_ZONE,
      terrain: DEFAULT_TERRAIN,
      cp: DEFAULT_CP,
      facadeZone: DEFAULT_FACADE_ZONE,
      returnPeriod: DEFAULT_RETURN_PERIOD,
      additionalDeadLoad: DEFAULT_ADDITIONAL_DEAD_LOAD_KGM2,
    });
    setHasCalculated(false);
    setErrorMsg(null);
    resultStore.clear();
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: 'var(--bg-main)',
        color: 'var(--text-primary)',
      }}
    >
      <Topbar
        projectName={projectName}
        onProjectNameChange={setProjectName}
        status={status}
        canCalculate={panel.isValid && !isCalculating}
        isCalculating={isCalculating}
        onCalculate={handleCalculate}
        onReset={handleReset}
        advancedOpen={advancedOpen}
        onAdvancedToggle={toggleAdvanced}
      />

      <AdvancedDrawer
        open={advancedOpen}
        activeTab={advancedTab}
        onActiveTabChange={changeAdvancedTab}
        onClose={closeAdvanced}
        currentMaterial={panel.draft.sections.durmiente.material}
        wind={{
          zone: windLoads.zone,
          terrain: windLoads.terrain,
          facadeZone: windLoads.facadeZone,
          returnPeriod: windLoads.returnPeriod,
          buildingHeight,
        }}
        onWindZoneChange={(zone) => patchWindLoads({ zone })}
        onWindTerrainChange={(terrain) => patchWindLoads({ terrain })}
        onWindFacadeZoneChange={(facadeZone) =>
          patchWindLoads({ facadeZone, cp: CP_BY_FACADE_ZONE[facadeZone] })
        }
        onWindReturnPeriodChange={(returnPeriod) =>
          patchWindLoads({ returnPeriod })
        }
      />

      {panel.firstError && (
        <div
          role="alert"
          style={{
            background: 'var(--danger-glow)',
            border: '1px solid rgba(190, 18, 60, 0.18)',
            borderLeft: '3px solid var(--danger)',
            color: 'var(--danger)',
            padding: '0.5rem 1.25rem',
            fontSize: '0.82rem',
            fontWeight: 500,
          }}
        >
          {panel.firstError}
        </div>
      )}

      {errorMsg && (
        <div
          role="status"
          style={{
            background: 'rgba(180, 83, 9, 0.08)',
            border: '1px solid rgba(180, 83, 9, 0.22)',
            borderLeft: '3px solid var(--warning)',
            color: 'var(--warning)',
            padding: '0.5rem 1.25rem',
            fontSize: '0.82rem',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span>{errorMsg}</span>
          <code
            style={{
              fontSize: 10,
              color: 'var(--text-muted)',
              fontFamily: 'JetBrains Mono, monospace',
            }}
          >
            {SOLVER_BASE_URL}
          </code>
        </div>
      )}

      <main
        style={{
          flex: 1,
          display: 'flex',
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <EditorPanel
          panel={panel}
          buildingHeight={buildingHeight}
          onBuildingHeightChange={setBuildingHeight}
          windLoads={windLoads}
          onWindLoadsChange={patchWindLoads}
          width={sidebarWidth}
        />
        <ResizableDivider
          width={sidebarWidth}
          onWidthChange={setSidebarWidth}
          min={EDITOR_PANEL_MIN_WIDTH}
          max={EDITOR_PANEL_MAX_WIDTH}
          snap={EDITOR_PANEL_SNAP}
          defaultWidth={EDITOR_PANEL_DEFAULT_WIDTH}
          storageKey={STORAGE_SIDEBAR_WIDTH}
          controlsId="editor-sidebar"
        />
        <CanvasArea panel={panel.draft} />
      </main>
    </div>
  );
}

export default EditorView;
