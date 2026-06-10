/**
 * CanvasViewer — orquestador del visor del panel.
 *
 * Decide entre la vista 3D y la 2D, expone una toolbar flotante dentro
 * del propio lienzo (sin contaminar la app con knobs externos) y mantiene
 * el estado de la cámara/modo entre re-renders del padre.
 *
 * Diseño de la toolbar (esquina superior-derecha del lienzo):
 *   ┌────────────┬───────────────┬─────────┐
 *   │  3D | 2D   │ Sólido | Hilo │ ⟲ Reset │
 *   └────────────┴───────────────┴─────────┘
 *
 * La vista 2D no tiene toggle "Sólido/Hilo" (no aplica).
 */

import { useState } from 'react';

import type { PanelState } from '../../types';
import { PanelCanvas3D } from './PanelCanvas3D';
import { PanelCanvas2D } from './PanelCanvas2D';

export type ViewMode = '3d' | '2d';
export type ModelMode = 'solid' | 'wireframe';

export interface CanvasViewerProps {
  panel: PanelState;
  /** Vista inicial. */
  initialView?: ViewMode;
  /** Pieza seleccionada (controlado, opcional). */
  selectedPieceId?: string | null;
  onSelectPiece?: (id: string | null) => void;
}

export function CanvasViewer({
  panel,
  initialView = '3d',
  selectedPieceId,
  onSelectPiece,
}: CanvasViewerProps) {
  const [view, setView] = useState<ViewMode>(initialView);
  const [model, setModel] = useState<ModelMode>('solid');
  const [resetSignal, setResetSignal] = useState(0);

  function handleResetCamera() {
    setResetSignal((s) => s + 1);
  }

  return (
    <div
      style={{
        position: 'relative',
        flex: 1,
        display: 'flex',
        minHeight: 0,
        minWidth: 0,
      }}
    >
      {view === '3d' ? (
        <PanelCanvas3D
          panel={panel}
          modelMode={model}
          selectedPieceId={selectedPieceId}
          onSelectPiece={onSelectPiece}
          resetSignal={resetSignal}
        />
      ) : (
        <PanelCanvas2D
          panel={panel}
          selectedPieceId={selectedPieceId}
          onSelectPiece={onSelectPiece}
        />
      )}

      {/* Toolbar flotante */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          display: 'flex',
          gap: 6,
          padding: 4,
          background: 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(8px)',
          border: '1px solid var(--border-card)',
          borderRadius: 10,
          boxShadow: 'var(--shadow-lg)',
          fontSize: 12,
          fontWeight: 600,
          color: 'var(--text-secondary)',
        }}
      >
        <ToggleGroup
          value={view}
          options={[
            { value: '3d', label: '3D' },
            { value: '2d', label: '2D' },
          ]}
          onChange={(v) => setView(v as ViewMode)}
          aria-label="Cambiar vista"
        />
        {view === '3d' && (
          <>
            <Separator />
            <ToggleGroup
              value={model}
              options={[
                { value: 'solid', label: 'Sólido' },
                { value: 'wireframe', label: 'Hilos' },
              ]}
              onChange={(v) => setModel(v as ModelMode)}
              aria-label="Modo del modelo"
            />
            <Separator />
            <IconButton onClick={handleResetCamera} title="Centrar vista">
              <ResetIcon />
              <span style={{ fontSize: 11 }}>Reset</span>
            </IconButton>
          </>
        )}
      </div>

      {/* Hint flotante */}
      {view === '3d' && (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            padding: '6px 10px',
            background: 'rgba(11, 15, 25, 0.55)',
            border: '1px solid rgba(255, 255, 255, 0.10)',
            borderRadius: 6,
            fontSize: 11,
            fontWeight: 500,
            color: 'rgba(255, 255, 255, 0.85)',
            letterSpacing: 0.2,
            pointerEvents: 'none',
            maxWidth: 260,
          }}
        >
          Arrastra para orbitar · Shift + arrastrar para panear · Rueda para zoom
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// UI helpers internos a la toolbar
// ─────────────────────────────────────────────────────────────────────────────

interface ToggleOption {
  value: string;
  label: string;
}

interface ToggleGroupProps {
  value: string;
  options: ToggleOption[];
  onChange: (value: string) => void;
  'aria-label'?: string;
}

function ToggleGroup({ value, options, onChange, 'aria-label': aria }: ToggleGroupProps) {
  return (
    <div
      role="group"
      aria-label={aria}
      style={{ display: 'inline-flex', gap: 2, background: 'transparent' }}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            style={{
              padding: '6px 12px',
              border: 'none',
              borderRadius: 6,
              background: active ? 'var(--primary)' : 'transparent',
              color: active ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: 12,
              cursor: 'pointer',
              transition: 'background 0.15s ease, color 0.15s ease',
              fontFamily: 'inherit',
              letterSpacing: 0.3,
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function Separator() {
  return (
    <div
      style={{
        width: 1,
        margin: '4px 2px',
        background: 'var(--border-card)',
      }}
    />
  );
}

interface IconButtonProps {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}

function IconButton({ onClick, title, children }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '6px 10px',
        border: 'none',
        borderRadius: 6,
        background: 'transparent',
        color: 'var(--text-secondary)',
        cursor: 'pointer',
        fontFamily: 'inherit',
        fontSize: 12,
        fontWeight: 600,
        transition: 'background 0.15s ease, color 0.15s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'var(--primary-glow)';
        e.currentTarget.style.color = 'var(--primary)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = 'var(--text-secondary)';
      }}
    >
      {children}
    </button>
  );
}

function ResetIcon() {
  return (
    <svg
      width={13}
      height={13}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <polyline points="1 4 1 10 7 10" />
      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
    </svg>
  );
}

export default CanvasViewer;
