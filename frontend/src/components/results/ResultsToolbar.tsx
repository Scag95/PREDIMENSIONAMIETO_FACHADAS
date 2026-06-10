/**
 * ResultsToolbar — fila resumen bajo el StatusHero.
 *
 * Muestra, de izquierda a derecha:
 *  - Card con tres stats: cotas del panel, huecos, parámetros de viento
 *  - Botones contextuales: "Volver al diseño" y "Recalcular"
 *
 * Es lo que el usuario ve inmediatamente después del hero: una foto
 * rápida del input que generó el resultado + acciones disponibles.
 */

import { ArrowLeft, Ruler, Wind, Layers, RefreshCw } from 'lucide-react';

import { Button, Card } from '../ui';
import type { PanelState, WindParams } from '../../types';

export interface ResultsToolbarProps {
  panel: PanelState;
  wind: WindParams;
  onBackToEditor: () => void;
  onRecalculate: () => void;
  isCalculating: boolean;
}

export function ResultsToolbar({
  panel,
  wind,
  onBackToEditor,
  onRecalculate,
  isCalculating,
}: ResultsToolbarProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto',
        gap: '1rem',
        alignItems: 'stretch',
      }}
    >
      <Card
        variant="muted"
        padding="md"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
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
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          alignSelf: 'center',
        }}
      >
        <Button
          variant="ghost"
          size="sm"
          onClick={onBackToEditor}
          disabled={isCalculating}
          leftIcon={<ArrowLeft size={14} />}
        >
          Volver al diseño
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={onRecalculate}
          loading={isCalculating}
          disabled={isCalculating}
          leftIcon={<RefreshCw size={14} />}
        >
          {isCalculating ? 'Recalculando…' : 'Recalcular'}
        </Button>
      </div>
    </div>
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
