/**
 * Card — contenedor visual con borde, radio y sombra suave.
 *
 * Sustituye al `.glass-card` que se usa en App.tsx para envolver paneles
 * y secciones. Acepta `title` (eyebrow + heading) y `actions` (slot a la
 * derecha del header) sin obligar al consumidor a escribir el HTML.
 *
 * Variantes:
 *   - `surface` · fondo blanco puro (default), estilo "tarjeta limpia".
 *   - `muted`   · fondo `--surface-2` ligeramente más oscuro, para anidar.
 *   - `ghost`   · sin sombra, borde más sutil.
 */

import type { CSSProperties, ReactNode } from 'react';

export type CardVariant = 'surface' | 'muted' | 'ghost';

export interface CardProps {
  variant?: CardVariant;
  title?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  /** Padding interno. Default: 'lg' (1.5rem). */
  padding?: 'sm' | 'md' | 'lg' | 'none';
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

type CardPadding = NonNullable<CardProps['padding']>;

function paddingValue(p: CardPadding): string {
  switch (p) {
    case 'none':
      return '0';
    case 'sm':
      return '0.75rem';
    case 'md':
      return '1rem';
    case 'lg':
      return '1.5rem';
  }
}

export function Card({
  variant = 'surface',
  title,
  eyebrow,
  actions,
  padding = 'lg',
  className,
  style,
  children,
}: CardProps) {
  const baseStyle: CSSProperties = {
    background:
      variant === 'muted'
        ? 'var(--surface-2)'
        : variant === 'ghost'
          ? 'transparent'
          : 'var(--bg-card)',
    border: '1px solid var(--border-card)',
    borderRadius: 16,
    boxShadow: variant === 'ghost' ? 'none' : 'var(--shadow-lg)',
    padding: paddingValue(padding),
    transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
  };

  return (
    <section
      className={['glass-card', className].filter(Boolean).join(' ')}
      style={{ ...baseStyle, ...style }}
    >
      {(title || eyebrow || actions) && (
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            marginBottom: children ? '1rem' : 0,
          }}
        >
          <div>
            {eyebrow && (
              <div
                style={{
                  fontSize: '0.7rem',
                  letterSpacing: 1.2,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  color: 'var(--secondary)',
                  marginBottom: 4,
                }}
              >
                {eyebrow}
              </div>
            )}
            {title && (
              <h3
                style={{
                  fontSize: '1rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  letterSpacing: -0.2,
                }}
              >
                {title}
              </h3>
            )}
          </div>
          {actions && <div>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
