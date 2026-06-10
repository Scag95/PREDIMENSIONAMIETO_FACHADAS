/**
 * SectionHeader — encabezado pequeño para secciones del sidebar.
 *
 * Replica la pauta visual del wireframe v3: título tipo "eyebrow" (uppercase
 * verde + tracking amplio) más un hint opcional a la derecha. No tiene
 * borde ni padding propio; lo aporta el contenedor.
 */

import type { ReactNode } from 'react';

export interface SectionHeaderProps {
  title: ReactNode;
  hint?: ReactNode;
}

export function SectionHeader({ title, hint }: SectionHeaderProps) {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.5rem',
        padding: '0 0 0.4rem',
        borderBottom: '1px solid var(--border-card)',
      }}
    >
      <h3
        style={{
          fontSize: '0.72rem',
          fontWeight: 700,
          color: 'var(--primary)',
          letterSpacing: 1.2,
          textTransform: 'uppercase',
        }}
      >
        {title}
      </h3>
      {hint && (
        <span
          style={{
            fontSize: '0.7rem',
            color: 'var(--text-muted)',
            fontWeight: 500,
          }}
        >
          {hint}
        </span>
      )}
    </header>
  );
}
