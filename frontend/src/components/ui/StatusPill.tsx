/**
 * StatusPill — etiqueta de estado compacta con dot opcional.
 *
 * Reemplaza el patrón `.status-badge` + `.status-dot.connected`/`.disconnected`
 * con cinco variantes semánticas que el resto de la app ya necesita:
 *
 *   - `draft`     · gris,    estado inicial / sin calcular
 *   - `ok`        · verde,   cumple (PASS)
 *   - `warn`      · ámbar,   advertencia (cerca del límite)
 *   - `bad`       · rojo,    no cumple (FAIL)
 *   - `modified`  · madera,  hay cambios sin recalcular
 *   - `info`      · neutro,  mensajes de progreso o estado del backend
 *
 * Si `label` se omite, se usa un texto por defecto coherente con la
 * variante. El `dot` se renderiza con un color heredado de la variante.
 */

import type { CSSProperties, ReactNode } from 'react';

export type StatusPillVariant =
  | 'draft'
  | 'ok'
  | 'warn'
  | 'bad'
  | 'modified'
  | 'info';

export interface StatusPillProps {
  variant: StatusPillVariant;
  label?: ReactNode;
  /** Muestra el dot circular a la izquierda. */
  dot?: boolean;
  /** Tamaño de fuente. Default: 0.85rem. */
  size?: 'sm' | 'md';
  className?: string;
  style?: CSSProperties;
  title?: string;
}

interface VariantSpec {
  bg: string;
  fg: string;
  border: string;
  dot: string;
  defaultLabel: string;
}

const VARIANTS: Record<StatusPillVariant, VariantSpec> = {
  draft: {
    bg: '#f1f4f2',
    fg: 'var(--text-secondary)',
    border: 'var(--border-card)',
    dot: 'var(--text-muted)',
    defaultLabel: 'Borrador',
  },
  ok: {
    bg: 'var(--success-glow)',
    fg: 'var(--success)',
    border: 'rgba(21, 128, 61, 0.25)',
    dot: 'var(--success)',
    defaultLabel: 'Cumple',
  },
  warn: {
    bg: 'var(--warning-glow)',
    fg: 'var(--warning)',
    border: 'rgba(180, 83, 9, 0.25)',
    dot: 'var(--warning)',
    defaultLabel: 'Atención',
  },
  bad: {
    bg: 'var(--danger-glow)',
    fg: 'var(--danger)',
    border: 'rgba(190, 18, 60, 0.25)',
    dot: 'var(--danger)',
    defaultLabel: 'No cumple',
  },
  modified: {
    bg: 'rgba(223, 156, 44, 0.10)',
    fg: '#a16207',
    border: 'rgba(223, 156, 44, 0.30)',
    dot: 'var(--secondary)',
    defaultLabel: 'Cambios sin calcular',
  },
  info: {
    bg: 'rgba(36, 64, 40, 0.06)',
    fg: 'var(--primary)',
    border: 'rgba(36, 64, 40, 0.20)',
    dot: 'var(--primary)',
    defaultLabel: 'Info',
  },
};

export function StatusPill({
  variant,
  label,
  dot = true,
  size = 'md',
  className,
  style,
  title,
}: StatusPillProps) {
  const spec = VARIANTS[variant];
  return (
    <span
      className={['status-pill', `status-pill--${variant}`, className]
        .filter(Boolean)
        .join(' ')}
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: size === 'sm' ? '3px 8px' : '5px 12px',
        fontSize: size === 'sm' ? '0.72rem' : '0.78rem',
        fontWeight: 600,
        borderRadius: 999,
        background: spec.bg,
        color: spec.fg,
        border: `1px solid ${spec.border}`,
        letterSpacing: 0.2,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {dot && (
        <span
          aria-hidden
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: spec.dot,
            boxShadow: `0 0 6px ${spec.dot}`,
            flexShrink: 0,
          }}
        />
      )}
      {label ?? spec.defaultLabel}
    </span>
  );
}
