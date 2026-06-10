/**
 * EditorView — vista principal del editor del Predimensionador.
 *
 * Compone:
 *  - Topbar con marca, nombre del proyecto, estado y botón Calcular.
 *  - Sidebar de 340px (EditorPanel) con las 4 secciones del formulario.
 *  - Área central (CanvasArea) con la vista previa del panel.
 *
 * Esta vista usa el hook `usePanelDraft` para el estado del panel y mantiene
 * en local el estado de viento/cargas (lo lifteamos al reducer en un paso
 * futuro). El botón Calcular muestra una espera no cancelable y, al
 * terminar, hace commit del draft al active (en pasos posteriores aquí
 * llamaremos al backend real).
 */

import { useMemo, useState } from 'react';

import { Topbar } from '../components/topbar';
import { EditorPanel, CanvasArea } from '../components/editor';
import type { WindLoadsState } from '../components/editor';
import { usePanelDraft } from '../hooks/usePanelDraft';
import {
  DEFAULT_ADDITIONAL_DEAD_LOAD_KGM2,
  DEFAULT_BUILDING_HEIGHT_M,
  DEFAULT_CP,
  DEFAULT_TERRAIN,
} from '../lib/wind';

export function EditorView() {
  const panel = usePanelDraft();
  const [projectName, setProjectName] = useState('Panel sin nombre');
  const [buildingHeight, setBuildingHeight] = useState(DEFAULT_BUILDING_HEIGHT_M);
  const [windLoads, setWindLoads] = useState<WindLoadsState>({
    terrain: DEFAULT_TERRAIN,
    cp: DEFAULT_CP,
    additionalDeadLoad: DEFAULT_ADDITIONAL_DEAD_LOAD_KGM2,
  });
  const [isCalculating, setIsCalculating] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);

  function patchWindLoads(patch: Partial<WindLoadsState>) {
    setWindLoads((prev) => ({ ...prev, ...patch }));
  }

  const status: 'draft' | 'modified' | 'ok' = useMemo(() => {
    if (!hasCalculated) return 'draft';
    if (panel.dirty) return 'modified';
    return 'ok';
  }, [hasCalculated, panel.dirty]);

  async function handleCalculate() {
    if (isCalculating) return;
    if (!panel.isValid) return;
    setIsCalculating(true);
    try {
      // STUB: simulamos la latencia del backend. En el siguiente paso, aquí
      // llamaremos al solver real (POST al backend) y guardaremos el
      // resultado en estado para la vista de resultados.
      await new Promise((resolve) => setTimeout(resolve, 900));
      panel.commit();
      setHasCalculated(true);
    } finally {
      setIsCalculating(false);
    }
  }

  function handleReset() {
    if (isCalculating) return;
    panel.reset();
    setProjectName('Panel sin nombre');
    setBuildingHeight(DEFAULT_BUILDING_HEIGHT_M);
    setWindLoads({
      terrain: DEFAULT_TERRAIN,
      cp: DEFAULT_CP,
      additionalDeadLoad: DEFAULT_ADDITIONAL_DEAD_LOAD_KGM2,
    });
    setHasCalculated(false);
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
        />
        <CanvasArea panel={panel.draft} />
      </main>
    </div>
  );
}

export default EditorView;
