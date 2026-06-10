/**
 * RatioBar — barra horizontal que visualiza el ratio de aprovechamiento
 * (0…1.2) con umbrales visuales:
 *
 *   < 0.7  · verde      (ok)
 *   < 1.0  · ámbar      (warn, "cerca del límite")
 *   ≥ 1.0  · rojo       (fail, "no cumple")
 *
 * El valor se muestra con un decimal; la barra incluye una marca a 1.0
 * (límite normativo) y otra a 0.7 (umbral de aviso).
 */

import type { CSSProperties } from 'react';

export interface RatioBarProps {
  /** Ratio 0‥~1.2. Valores > 1.1 se renderizan como "rojo saturado". */
  ratio: number;
  /** Muestra el número a la derecha de la barra. Default: true. */
  showValue?: boolean;
  /** Muestra los ticks normativos. Default: true. */
  showTicks?: boolean;
  /** Muestra la etiqueta de la pieza. Default: false. */
  showLabel?: boolean;
  /** Etiqueta opcional. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

function colorForRatio(ratio: number): { bg: string; fg: string } {
  if (ratio < 0.7) {
    return { bg: 'var(--success)', fg: 'var(--success)' };
  }
  if (ratio < 1.0) {
    return { bg: 'var(--warning)', fg: 'var(--warning)' };
  }
  return { bg: 'var(--danger)', fg: 'var(--danger)' };
}

function glowFor(ratio: number): string {
  if (ratio < 0.7) return 'rgba(21, 128, 61, 0.25)';
  if (ratio < 1.0) return 'rgba(180, 83, 9, 0.25)';
  return 'rgba(190, 18, 60, 0.25)';
}

export function RatioBar({
  ratio,
  showValue = true,
  showTicks = true,
  showLabel = false,
  label,
  className,
  style,
}: RatioBarProps) {
  const value = Math.max(0, Math.min(ratio, 1.2));
  const widthPct = (value / 1.2) * 100;
  const colors = colorForRatio(ratio);
  const glow = glowFor(ratio);

  return (
    <div
      className={['ratio-bar', className].filter(Boolean).join(' ')}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        ...style,
      }}
    >
      {showLabel && label && (
        <span
          style={{
            fontSize: '0.8rem',
            color: 'var(--text-secondary)',
            minWidth: 80,
          }}
        >
          {label}
        </span>
      )}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={1.2}
        aria-valuenow={Number(ratio.toFixed(2))}
        style={{
          position: 'relative',
          flex: 1,
          height: 8,
          background: 'var(--surface-2, #f1f4f2)',
          borderRadius: 999,
          border: '1px solid var(--border-card)',
          overflow: 'hidden',
        }}
      >
        {/* barra rellena */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: `${widthPct}%`,
            background: colors.bg,
            boxShadow: `0 0 8px ${glow}`,
            transition: 'width 0.4s ease',
          }}
        />
        {/* tick a 1.0 (límite normativo) */}
        {showTicks && (
          <div
            aria-hidden
            style={{
              position: 'absolute',
              left: `${(1.0 / 1.2) * 100}%`,
              top: -2,
              bottom: -2,
              width: 2,
              background: 'var(--danger)',
              opacity: 0.5,
            }}
          />
        )}
        {/* tick a 0.7 (umbral warn) */}
        {showTicks && (
          <div
            aria-hidden
            style={{
              position: 'absolute',
              left: `${(0.7 / 1.2) * 100}%`,
              top: -2,
              bottom: -2,
              width: 1.5,
              background: 'var(--warning)',
              opacity: 0.55,
            }}
          />
        )}
      </div>
      {showValue && (
        <span
          style={{
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            fontVariantNumeric: 'tabular-nums',
            fontSize: '0.85rem',
            fontWeight: 600,
            color: colors.fg,
            minWidth: 44,
            textAlign: 'right',
          }}
        >
          {(ratio * 100).toFixed(0)}%
        </span>
      )}
    </div>
  );
}
