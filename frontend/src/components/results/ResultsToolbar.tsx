/**
 * ResultsToolbar — fila resumen bajo el StatusHero.
 *
 * Muestra, en una sola card, los stats del input que generó el resultado:
 *   - Cotas del panel
 *   - Huecos
 *   - Parámetros de viento
 *
 * Los botones de acción ("Volver al diseño" / "Recalcular") viven en el
 * Topbar para evitar duplicación.
 */

import { Ruler, Wind, Layers } from 'lucide-react';

import { Card } from '../ui';
import type { PanelState, WindParams } from '../../types';

export interface ResultsToolbarProps {
  panel: PanelState;
  wind: WindParams;
}

export function ResultsToolbar({ panel, wind }: ResultsToolbarProps) {
  return (
    <Card
      variant="muted"
      padding="md"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '1rem',
      }}
    >
      <ToolbarStat
        icon={<Ruler size={14} />}
        label="Panel"
        value={`${panel.width.toFixed(2)} × ${panel.height.toFixed(2)} m`}
      />
      <ToolbarStat
        icon={<Layers size={14} />}
        label="Huecos"
        value={`${panel.openings.length}`}
        detail={panel.openings
          .map((op) => (op.type === 'puerta' ? 'puerta' : 'ventana'))
          .join(' · ')}
      />
      <ToolbarStat
        icon={<Wind size={14} />}
        label="Viento"
        value={`Zona ${wind.zone} · Asp. ${wind.terrain}`}
        detail={`h ${wind.buildingHeight.toFixed(1)} m · Cp ${wind.cp.toFixed(2)}`}
      />
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface ToolbarStatProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail?: string;
}

function ToolbarStat({ icon, label, value, detail }: ToolbarStatProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          fontSize: '0.65rem',
          fontWeight: 600,
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
        }}
      >
        {icon}
        {label}
      </div>
      <div
        style={{
          fontSize: '0.95rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        }}
      >
        {value}
      </div>
      {detail && (
        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          {detail}
        </div>
      )}
    </div>
  );
}
