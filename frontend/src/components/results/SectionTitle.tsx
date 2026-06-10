/**
 * SectionTitle — encabezado de sección con eyebrow + título + hint opcional.
 *
 * Usado en ResultsView para titular el grid de elementos. Sigue la
 * convención visual de las secciones del sidebar del editor (eyebrow
 * pequeño + título en color primario).
 */

import type { ReactNode } from 'react';

export interface SectionTitleProps {
  eyebrow: string;
  title: string;
  hint?: ReactNode;
}

export function SectionTitle({ eyebrow, title, hint }: SectionTitleProps) {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 12,
        marginBottom: 12,
      }}
    >
      <div>
        <div
          style={{
            fontSize: '0.7rem',
            fontWeight: 600,
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            color: 'var(--secondary)',
            marginBottom: 4,
          }}
        >
          {eyebrow}
        </div>
        <h3
          style={{
            fontSize: '1.1rem',
            fontWeight: 600,
            color: 'var(--text-primary)',
            letterSpacing: -0.2,
          }}
        >
          {title}
        </h3>
      </div>
      {hint && (
        <span
          style={{
            fontSize: '0.75rem',
            color: 'var(--text-muted)',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          }}
        >
          {hint}
        </span>
      )}
    </header>
  );
}
