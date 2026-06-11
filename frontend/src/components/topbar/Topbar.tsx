/**
 * Topbar — barra superior del editor y de la vista de resultados.
 *
 * Compone (de izquierda a derecha):
 *  - Logo + nombre del producto (LignumTech · Predimensionador)
 *  - Nombre del proyecto (input opcional en editor, sólo display en resultados)
 *  - Pill de estado (Borrador · Cambios sin calcular · Cumple · No cumple)
 *  - Botones contextuales según `mode`:
 *      · 'editor'  → Reiniciar (ghost) + Calcular (primary con loading)
 *      · 'results' → Volver al diseño (ghost) + Recalcular (primary con loading)
 *
 * En modo resultados el nombre del proyecto es de sólo lectura (lo gestiona
 * la vista de editor) y se muestra un sello "Cálculo guardado".
 */

import { RotateCcw, Hammer, ArrowLeft, RefreshCw, CheckCheck, SlidersHorizontal } from 'lucide-react';

import { Button, StatusPill, type StatusPillVariant } from '../ui';

export type TopbarMode = 'editor' | 'results';

export interface TopbarProps {
  projectName: string;
  onProjectNameChange?: (value: string) => void;
  /** Estado global del cálculo. */
  status: 'draft' | 'modified' | 'ok' | 'warn' | 'bad';
  /** Si true, deshabilita Calcular (p.ej. el draft no pasa validación). */
  canCalculate: boolean;
  /** Si true, el botón Calcular muestra spinner y no se puede cancelar. */
  isCalculating: boolean;
  /** 'editor' = Calcular/Reset · 'results' = Volver/Recalcular. */
  mode?: TopbarMode;
  onCalculate: () => void;
  onReset?: () => void;
  onBackToEditor?: () => void;
  /** Si se pasa, muestra el botón "Avanzado" que abre/cierra el cajón. */
  advancedOpen?: boolean;
  onAdvancedToggle?: () => void;
}

const STATUS_LABEL: Record<TopbarProps['status'], string> = {
  draft: 'Borrador',
  modified: 'Cambios sin calcular',
  ok: 'Predimensionado · Cumple',
  warn: 'Predimensionado · Atención',
  bad: 'Predimensionado · No cumple',
};

const STATUS_VARIANT: Record<TopbarProps['status'], StatusPillVariant> = {
  draft: 'draft',
  modified: 'modified',
  ok: 'ok',
  warn: 'warn',
  bad: 'bad',
};

export function Topbar({
  projectName,
  onProjectNameChange,
  status,
  canCalculate,
  isCalculating,
  mode = 'editor',
  onCalculate,
  onReset,
  onBackToEditor,
  advancedOpen,
  onAdvancedToggle,
}: TopbarProps) {
  const isResults = mode === 'results';
  const isProjectReadonly = isResults || !onProjectNameChange;

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        padding: '0.75rem 1.25rem',
        background: 'var(--bg-card)',
        borderBottom: '1px solid var(--border-card)',
        boxShadow: 'var(--shadow-sm)',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
        <Brand />
        <div
          aria-hidden
          style={{
            width: 1,
            height: 28,
            background: 'var(--border-card)',
          }}
        />
        {isProjectReadonly ? (
          <div
            aria-label="Nombre del proyecto"
            style={{
              fontSize: '0.95rem',
              fontWeight: 500,
              color: 'var(--text-primary)',
              minWidth: 180,
              maxWidth: 360,
              padding: '0.25rem 0.4rem',
              borderRadius: 6,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {projectName}
          </div>
        ) : (
          <input
            value={projectName}
            onChange={(e) => onProjectNameChange(e.target.value)}
            aria-label="Nombre del proyecto"
            placeholder="Nombre del proyecto"
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              font: 'inherit',
              fontSize: '0.95rem',
              fontWeight: 500,
              color: 'var(--text-primary)',
              minWidth: 180,
              maxWidth: 360,
              padding: '0.25rem 0.4rem',
              borderRadius: 6,
            }}
          />
        )}
        {isResults && (
          <span
            aria-label="Cálculo guardado"
            title="Resultado guardado en memoria"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.7rem',
              fontWeight: 600,
              color: 'var(--success)',
              background: 'var(--success-glow)',
              border: '1px solid rgba(21, 128, 61, 0.22)',
              padding: '3px 8px',
              borderRadius: 999,
              letterSpacing: 0.3,
            }}
          >
            <CheckCheck size={11} />
            Cálculo guardado
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <StatusPill variant={STATUS_VARIANT[status]} label={STATUS_LABEL[status]} />

        {isResults ? (
          <>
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
              size="md"
              onClick={onCalculate}
              loading={isCalculating}
              disabled={isCalculating}
              leftIcon={<RefreshCw size={14} />}
            >
              {isCalculating ? 'Calculando…' : 'Recalcular'}
            </Button>
          </>
        ) : (
          <>
            {onAdvancedToggle && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onAdvancedToggle}
                disabled={isCalculating}
                aria-expanded={advancedOpen}
                aria-controls="advanced-drawer"
                style={
                  advancedOpen
                    ? {
                        background: 'var(--primary-glow)',
                        color: 'var(--primary)',
                        borderColor: 'var(--primary)',
                      }
                    : undefined
                }
                leftIcon={<SlidersHorizontal size={14} />}
              >
                Avanzado
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              disabled={isCalculating}
              leftIcon={<RotateCcw size={14} />}
            >
              Reiniciar
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={onCalculate}
              loading={isCalculating}
              disabled={!canCalculate || isCalculating}
              leftIcon={<Hammer size={14} />}
            >
              {isCalculating ? 'Calculando…' : 'Calcular'}
            </Button>
          </>
        )}
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function Brand() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div
        aria-hidden
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          background: 'var(--primary)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: 14,
          boxShadow: '0 2px 6px rgba(36, 64, 40, 0.2)',
        }}
      >
        L<span style={{ color: 'var(--secondary)' }}>T</span>
      </div>
      <div style={{ lineHeight: 1.15 }}>
        <div
          style={{
            fontSize: '0.92rem',
            fontWeight: 700,
            color: 'var(--primary)',
            letterSpacing: -0.2,
          }}
        >
          LignumTech
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
          Predimensionador de Fachadas
        </div>
      </div>
    </div>
  );
}
