/**
 * CanvasArea — área central del editor.
 *
 * Compone la barra de estadísticas (panel/área/huecos) y el visor del panel
 * (`CanvasViewer`). El visor decide internamente si mostrar 3D o 2D y trae
 * su propia toolbar flotante; aquí solo nos preocupamos del contexto.
 *
 * Se actualiza en tiempo real al editar el draft del panel desde el sidebar.
 */

import { useMemo } from 'react';

import type { PanelState } from '../../types';
import { CanvasViewer } from '../canvas';

export interface CanvasAreaProps {
  panel: PanelState;
}

export function CanvasArea({ panel }: CanvasAreaProps) {
  const { width, height, openings } = panel;

  const summary = useMemo(
    () => ({
      areaTotal: width * height,
      areaHuecos: openings.reduce((sum, op) => sum + op.w * op.h, 0),
    }),
    [width, height, openings],
  );

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        minHeight: 0,
        background: '#fafaf6',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.75rem 1.25rem',
          borderBottom: '1px solid var(--border-card)',
          background: 'var(--bg-card)',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
          <Stat label="Panel" value={`${width.toFixed(2)} × ${height.toFixed(2)} m`} />
          <Stat label="Área" value={`${summary.areaTotal.toFixed(2)} m²`} />
          <Stat
            label="Huecos"
            value={
              openings.length
                ? `${openings.length} · ${summary.areaHuecos.toFixed(2)} m²`
                : 'Sin huecos'
            }
          />
        </div>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          Vista 3D editable · cambia a 2D desde la esquina superior derecha
        </div>
      </div>

      <div
        style={{
          flex: 1,
          padding: '1.25rem',
          display: 'flex',
          minHeight: 0,
          minWidth: 0,
        }}
      >
        <CanvasViewer panel={panel} />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface StatProps {
  label: string;
  value: string;
}

function Stat({ label, value }: StatProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <span
        style={{
          fontSize: '0.62rem',
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          fontWeight: 600,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: '0.82rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </span>
    </div>
  );
}

export default CanvasArea;
