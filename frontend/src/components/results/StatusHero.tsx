/**
 * StatusHero — la card grande al inicio de la vista de resultados.
 *
 * Muestra, de un vistazo:
 *  - Estado global del cálculo (Cumple / Atención / No cumple)
 *  - Ratio global de aprovechamiento (número grande + barra)
 *  - Chips resumen: nº de elementos, huecos, terreno, qe en coronación
 *  - Indicador de "resultado obsoleto" si el panel cambió desde el cálculo
 *
 * El hero se renderiza en gradiente verde/ámbar/rojo según estado, pero
 * sigue las reglas de restraint: un solo color de acento, sin decoración
 * extra.
 */

import { useMemo } from 'react';
import { AlertCircle, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';

import type { CalculationResult, PanelState, WindParams } from '../../types';
import { RatioBar } from './RatioBar';
import { StatusPill, type StatusPillVariant } from '../ui';

export interface StatusHeroProps {
  result: CalculationResult;
  panel: PanelState;
  wind: WindParams;
  /** True si el panel cambió desde el último cálculo (panel.dirty). */
  isStale: boolean;
}

interface HeroSpec {
  bg: string;
  fg: string;
  border: string;
  pill: StatusPillVariant;
  pillLabel: string;
  Icon: typeof CheckCircle2;
  headline: string;
  lede: string;
}

function specFor(status: 'ok' | 'warn' | 'fail' | undefined): HeroSpec {
  if (status === 'fail') {
    return {
      bg: 'linear-gradient(135deg, rgba(190, 18, 60, 0.05) 0%, rgba(190, 18, 60, 0.12) 100%)',
      fg: 'var(--danger)',
      border: 'rgba(190, 18, 60, 0.25)',
      pill: 'bad',
      pillLabel: 'No cumple',
      Icon: AlertCircle,
      headline: 'Algún elemento no cumple',
      lede: 'Revisa las cards de abajo. Una o más piezas superan el 100% de su capacidad.',
    };
  }
  if (status === 'warn') {
    return {
      bg: 'linear-gradient(135deg, rgba(180, 83, 9, 0.05) 0%, rgba(180, 83, 9, 0.12) 100%)',
      fg: 'var(--warning)',
      border: 'rgba(180, 83, 9, 0.30)',
      pill: 'warn',
      pillLabel: 'Atención',
      Icon: AlertTriangle,
      headline: 'Cerca del límite normativo',
      lede: 'El cálculo cumple, pero alguna pieza trabaja por encima del 70% de su capacidad.',
    };
  }
  return {
    bg: 'linear-gradient(135deg, rgba(21, 128, 61, 0.04) 0%, rgba(36, 64, 40, 0.10) 100%)',
    fg: 'var(--success)',
    border: 'rgba(21, 128, 61, 0.25)',
    pill: 'ok',
    pillLabel: 'Cumple',
    Icon: CheckCircle2,
    headline: 'Predimensionado válido',
    lede: 'Todos los elementos del panel están por debajo de su capacidad normativa.',
  };
}

function fmtTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StatusHero({ result, panel, wind, isStale }: StatusHeroProps) {
  const status = result.global_status ?? 'ok';
  const ratio = result.global_ratio ?? 0;
  const spec = useMemo(() => specFor(status), [status]);
  const Icon = spec.Icon;

  // Resumen de checks globales (los contamos en `pieces`).
  const counts = useMemo(() => {
    const acc = { ok: 0, warn: 0, fail: 0 };
    if (result.pieces) {
      for (const piece of Object.values(result.pieces)) {
        const s = piece.status ?? 'ok';
        acc[s] += 1;
      }
    }
    return acc;
  }, [result.pieces]);

  const summary = (result as CalculationResult & { summary?: Record<string, unknown> }).summary;
  const qeKpa = typeof summary?.qe_kpa === 'number' ? summary.qe_kpa : null;
  const ce = typeof summary?.ce === 'number' ? summary.ce : null;

  return (
    <section
      aria-label="Resumen del cálculo"
      style={{
        position: 'relative',
        background: spec.bg,
        border: `1px solid ${spec.border}`,
        borderRadius: 18,
        padding: '1.75rem 2rem',
        boxShadow: 'var(--shadow-lg)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          gap: '1.5rem',
          alignItems: 'center',
        }}
      >
        {/* Lado izquierdo: status + headline + lede + chips */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <StatusPill variant={spec.pill} label={spec.pillLabel} />
            {isStale && (
              <span
                title="El panel cambió desde el último cálculo"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: '#a16207',
                  background: 'rgba(223, 156, 44, 0.10)',
                  border: '1px solid rgba(223, 156, 44, 0.30)',
                  padding: '4px 10px',
                  borderRadius: 999,
                }}
              >
                <Clock size={11} />
                Resultado obsoleto
              </span>
            )}
          </div>
          <h2
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: -0.4,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Icon size={26} color={spec.fg} />
            {spec.headline}
          </h2>
          <p
            style={{
              fontSize: '0.92rem',
              color: 'var(--text-secondary)',
              maxWidth: 560,
              lineHeight: 1.5,
            }}
          >
            {spec.lede}
          </p>

          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginTop: 4,
            }}
          >
            <Chip label="Elementos" value={String(counts.ok + counts.warn + counts.fail)} />
            <Chip
              label="Cumplen"
              value={String(counts.ok)}
              tone="ok"
            />
            <Chip
              label="Atención"
              value={String(counts.warn)}
              tone={counts.warn > 0 ? 'warn' : 'muted'}
            />
            <Chip
              label="No cumplen"
              value={String(counts.fail)}
              tone={counts.fail > 0 ? 'bad' : 'muted'}
            />
            <Chip label="Huecos" value={String(panel.openings.length)} />
            <Chip
              label="Viento"
              value={qeKpa !== null ? `${qeKpa.toFixed(2)} kN/m²` : '—'}
              hint={ce !== null ? `ce ${ce.toFixed(2)}` : undefined}
            />
            <Chip
              label="Aspereza"
              value={`Grado ${wind.terrain}`}
            />
          </div>
        </div>

        {/* Lado derecho: ratio grande + barra */}
        <div
          style={{
            minWidth: 260,
            maxWidth: 320,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            alignItems: 'stretch',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-card)',
            borderRadius: 14,
            padding: '1.1rem 1.25rem',
          }}
        >
          <div
            style={{
              fontSize: '0.7rem',
              fontWeight: 600,
              letterSpacing: 1.2,
              textTransform: 'uppercase',
              color: 'var(--text-secondary)',
            }}
          >
            Ratio global
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 6,
            }}
          >
            <span
              style={{
                fontSize: '2.4rem',
                fontWeight: 700,
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                fontVariantNumeric: 'tabular-nums',
                color: spec.fg,
                lineHeight: 1,
              }}
            >
              {(ratio * 100).toFixed(0)}
            </span>
            <span
              style={{
                fontSize: '1.1rem',
                fontWeight: 600,
                color: 'var(--text-secondary)',
              }}
            >
              %
            </span>
            <span
              style={{
                marginLeft: 'auto',
                fontSize: '0.7rem',
                color: 'var(--text-muted)',
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
              }}
            >
              máx {((result.global_ratio ?? 0) * 100).toFixed(1)}%
            </span>
          </div>
          <RatioBar ratio={ratio} showValue={false} />
          <div
            style={{
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            }}
          >
            <span>0%</span>
            <span style={{ color: 'var(--warning)' }}>70%</span>
            <span style={{ color: 'var(--danger)' }}>100%</span>
          </div>
        </div>
      </div>

      {/* Sello de tiempo */}
      {typeof summary?.computed_at === 'number' && (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: 12,
            right: 16,
            fontSize: '0.7rem',
            color: 'var(--text-muted)',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          }}
        >
          {fmtTime(summary.computed_at as number)}
        </div>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Chip interno — visual pequeño para datos auxiliares.
// ─────────────────────────────────────────────────────────────────────────────

interface ChipProps {
  label: string;
  value: string;
  tone?: 'default' | 'ok' | 'warn' | 'bad' | 'muted';
  hint?: string;
}

function Chip({ label, value, tone = 'default', hint }: ChipProps) {
  const palette = {
    default: { bg: 'var(--bg-card)', fg: 'var(--text-primary)', border: 'var(--border-card)' },
    ok: { bg: 'var(--success-glow)', fg: 'var(--success)', border: 'rgba(21, 128, 61, 0.25)' },
    warn: { bg: 'var(--warning-glow)', fg: 'var(--warning)', border: 'rgba(180, 83, 9, 0.25)' },
    bad: { bg: 'var(--danger-glow)', fg: 'var(--danger)', border: 'rgba(190, 18, 60, 0.25)' },
    muted: { bg: 'var(--surface-2, #f1f4f2)', fg: 'var(--text-muted)', border: 'var(--border-card)' },
  }[tone];

  return (
    <span
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        gap: 1,
        padding: '6px 10px',
        background: palette.bg,
        border: `1px solid ${palette.border}`,
        borderRadius: 10,
        minWidth: 0,
      }}
      title={hint}
    >
      <span
        style={{
          fontSize: '0.62rem',
          fontWeight: 600,
          letterSpacing: 0.8,
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: '0.85rem',
          fontWeight: 600,
          color: palette.fg,
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        }}
      >
        {value}
      </span>
    </span>
  );
}
