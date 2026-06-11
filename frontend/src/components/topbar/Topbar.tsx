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

import { RotateCcw, Hammer, ArrowLeft, RefreshCw, SlidersHorizontal } from 'lucide-react';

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
        gap: 12,
        padding: '0.25rem 0.85rem',
        background: 'var(--bg-card)',
        borderBottom: '1px solid var(--border-card)',
        boxShadow: 'var(--shadow-sm)',
        flexWrap: 'nowrap',
        minHeight: 32,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexShrink: 1 }}>
        <Brand />
        <div
          aria-hidden
          style={{
            width: 1,
            height: 16,
            background: 'var(--border-card)',
            flexShrink: 0,
          }}
        />
        {isProjectReadonly ? (
          <div
            aria-label="Nombre del proyecto"
            style={{
              fontSize: '0.78rem',
              fontWeight: 500,
              color: 'var(--text-primary)',
              maxWidth: 280,
              padding: '0.1rem 0.3rem',
              borderRadius: 4,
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
              fontSize: '0.78rem',
              fontWeight: 500,
              color: 'var(--text-primary)',
              minWidth: 140,
              maxWidth: 280,
              padding: '0.1rem 0.3rem',
              borderRadius: 4,
            }}
          />
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <StatusPill variant={STATUS_VARIANT[status]} label={STATUS_LABEL[status]} size="sm" />

        {isResults ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={onBackToEditor}
              disabled={isCalculating}
              leftIcon={<ArrowLeft size={11} />}
            >
              Volver al diseño
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onCalculate}
              loading={isCalculating}
              disabled={isCalculating}
              leftIcon={<RefreshCw size={11} />}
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
                leftIcon={<SlidersHorizontal size={11} />}
              >
                Avanzado
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              disabled={isCalculating}
              leftIcon={<RotateCcw size={11} />}
            >
              Reiniciar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={onCalculate}
              loading={isCalculating}
              disabled={!canCalculate || isCalculating}
              leftIcon={<Hammer size={11} />}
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
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
      <div
        aria-hidden
        style={{
          width: 20,
          height: 20,
          borderRadius: 5,
          background: 'var(--primary)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: 9,
          boxShadow: '0 1px 2px rgba(36, 64, 40, 0.2)',
        }}
      >
        L<span style={{ color: 'var(--secondary)' }}>T</span>
      </div>
      <div style={{ lineHeight: 1.1, whiteSpace: 'nowrap' }}>
        <div
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            color: 'var(--primary)',
            letterSpacing: -0.2,
          }}
        >
          LignumTech
        </div>
      </div>
    </div>
  );
}
