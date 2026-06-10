/**
 * EditorPanel — sidebar de 340px del editor.
 *
 * Compone las 4 secciones del formulario (panel, huecos, secciones, viento)
 * y aporta el contenedor con scroll y separadores. No conoce los detalles
 * de ninguna sección — solo el orden y el espaciado.
 *
 * El estado de viento/cargas se mantiene fuera (en `EditorView`) porque el
 * reducer del panel no lo gestiona todavía (lo haremos en un paso futuro).
 */

import type { UsePanelDraft } from '../../hooks/usePanelDraft';
import { PanelSection } from './sections/PanelSection';
import { OpeningsSection } from './sections/OpeningsSection';
import { SectionsSection } from './sections/SectionsSection';
import {
  WindLoadsSection,
  type WindLoadsState,
} from './sections/WindLoadsSection';

export interface EditorPanelProps {
  panel: UsePanelDraft;
  buildingHeight: number;
  onBuildingHeightChange: (value: number) => void;
  windLoads: WindLoadsState;
  onWindLoadsChange: (patch: Partial<WindLoadsState>) => void;
}

export function EditorPanel({
  panel,
  buildingHeight,
  onBuildingHeightChange,
  windLoads,
  onWindLoadsChange,
}: EditorPanelProps) {
  // Mapeo error → field para que cada sección reciba solo los errores que
  // le competen. Útil para resaltar inputs en rojo sin acoplamiento.
  const errorByField = errorsByField(panel);

  return (
    <aside
      style={{
        width: 340,
        flexShrink: 0,
        background: 'var(--bg-card)',
        borderRight: '1px solid var(--border-card)',
        height: '100%',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem',
        padding: '1rem 1rem 6rem',
      }}
      aria-label="Panel de entradas"
    >
      <PanelSection
        panel={panel}
        buildingHeight={buildingHeight}
        onBuildingHeightChange={onBuildingHeightChange}
        errorByField={errorByField}
      />
      <OpeningsSection panel={panel} errorByField={errorByField} />
      <SectionsSection panel={panel} errorByField={errorByField} />
      <WindLoadsSection
        state={windLoads}
        buildingHeight={buildingHeight}
        onChange={onWindLoadsChange}
      />
    </aside>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function errorsByField(panel: UsePanelDraft): Record<string, string> {
  // El hook ya expone `firstError`; los errores estructurados están en
  // `state.validation.errors` pero no se reexportan aún. Para esta primera
  // versión, mostramos el primer error global como banner y el resto irá
  // a través del campo afectado cuando lo sumemos al hook.
  const out: Record<string, string> = {};
  if (panel.firstError) {
    // Sentinel para que el banner global lo muestre; sin field-mapping fino aún.
    out['__global'] = panel.firstError;
  }
  return out;
}
