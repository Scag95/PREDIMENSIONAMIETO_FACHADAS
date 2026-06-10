/**
 * ElementCard — card de un elemento estructural (durmiente, jamba, …).
 *
 * Muestra:
 *  - Encabezado con nombre + StatusPill
 *  - Sección asignada (45×145 C22, doble si aplica)
 *  - Barra de ratio de aprovechamiento
 *  - Métricas: momento máx, cortante, deformada vs admisible
 *
 * El borde lateral cambia de color según el status (semáforo) para
 * localizar a vista de pájaro qué piezas fallan en un grid grande.
 */

import { useMemo } from 'react';
import { Layers, Ruler, ArrowDownUp, Zap } from 'lucide-react';

import type { PieceResult, SectionConfig } from '../../types';
import { sectionFullLabel } from '../../lib/sections';
import { RatioBar } from './RatioBar';
import { StatusPill, type StatusPillVariant, Card } from '../ui';

export interface ElementCardProps {
  /** Clave = SectionElement. */
  elementKey: string;
  name: string;
  section: SectionConfig;
  result: PieceResult;
}

function borderFor(status: 'ok' | 'warn' | 'fail' | undefined): string {
  if (status === 'fail') return 'var(--danger)';
  if (status === 'warn') return 'var(--warning)';
  return 'var(--success)';
}

function variantFor(status: 'ok' | 'warn' | 'fail' | undefined): StatusPillVariant {
  if (status === 'fail') return 'bad';
  if (status === 'warn') return 'warn';
  return 'ok';
}

function fmt(n: number, digits = 2): string {
  return n.toFixed(digits);
}

export function ElementCard({ elementKey, name, section, result }: ElementCardProps) {
  const ratio = result.ratio ?? 0;
  const status = result.status ?? 'ok';

  const metrics = useMemo(
    () => ({
      moment:
        typeof result.max_moment_knm === 'number'
          ? (result.max_moment_knm as number)
          : null,
      shear:
        typeof result.max_shear_kn === 'number'
          ? (result.max_shear_kn as number)
          : null,
      defl:
        typeof result.deflection_mm === 'number'
          ? (result.deflection_mm as number)
          : null,
      deflLimit:
        typeof result.deflection_limit_mm === 'number'
          ? (result.deflection_limit_mm as number)
          : null,
    }),
    [result],
  );

  const deflRatio =
    metrics.defl !== null && metrics.deflLimit
      ? Math.min(1.2, metrics.defl / metrics.deflLimit)
      : null;

  return (
    <Card
      variant="surface"
      padding="md"
      style={{
        borderLeft: `3px solid ${borderFor(status)}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      {/* Header: nombre + status */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span
            aria-hidden
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              borderRadius: 6,
              background: 'var(--primary-glow)',
              color: 'var(--primary)',
              flexShrink: 0,
            }}
          >
            <Layers size={14} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h4
              style={{
                fontSize: '0.95rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                letterSpacing: -0.2,
                lineHeight: 1.2,
              }}
            >
              {name}
            </h4>
            <div
              style={{
                fontSize: '0.7rem',
                color: 'var(--text-muted)',
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                textTransform: 'lowercase',
                marginTop: 2,
              }}
            >
              {elementKey}
            </div>
          </div>
        </div>
        <StatusPill variant={variantFor(status)} dot />
      </header>

      {/* Sección */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: '0.78rem',
          color: 'var(--text-secondary)',
        }}
      >
        <Ruler size={12} />
        {sectionFullLabel(section)}
      </div>

      {/* Ratio principal */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          paddingTop: 4,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            fontSize: '0.7rem',
            letterSpacing: 0.6,
            textTransform: 'uppercase',
            color: 'var(--text-muted)',
            fontWeight: 600,
          }}
        >
          <span>Aprovechamiento</span>
          <span
            style={{
              color: 'var(--text-secondary)',
              fontFamily: 'JetBrains Mono, ui-monospace, monospace',
              letterSpacing: 0,
              textTransform: 'none',
              fontSize: '0.72rem',
            }}
          >
            ELU
          </span>
        </div>
        <RatioBar ratio={ratio} />
      </div>

      {/* Métricas */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.5rem 1rem',
          marginTop: 4,
          paddingTop: 10,
          borderTop: '1px dashed var(--border-card)',
        }}
      >
        <Metric
          icon={<Zap size={11} />}
          label="Momento"
          value={metrics.moment !== null ? `${fmt(metrics.moment)} kN·m` : '—'}
        />
        <Metric
          icon={<ArrowDownUp size={11} />}
          label="Cortante"
          value={metrics.shear !== null ? `${fmt(metrics.shear)} kN` : '—'}
        />
        {metrics.defl !== null && metrics.deflLimit !== null ? (
          <div
            style={{
              gridColumn: '1 / -1',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.78rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 18,
                height: 18,
                borderRadius: 4,
                background: 'var(--primary-glow)',
                color: 'var(--primary)',
                flexShrink: 0,
              }}
            >
              <ArrowDownUp size={11} style={{ transform: 'rotate(90deg)' }} />
            </span>
            <span style={{ minWidth: 64 }}>Deformada</span>
            <span
              style={{
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                fontWeight: 600,
                color:
                  deflRatio !== null && deflRatio > 1
                    ? 'var(--danger)'
                    : 'var(--text-primary)',
              }}
            >
              {fmt(metrics.defl, 1)} mm
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              / L/{Math.round(200)}
            </span>
            <span
              style={{
                marginLeft: 'auto',
                color: 'var(--text-muted)',
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                fontSize: '0.7rem',
              }}
            >
              lim. {fmt(metrics.deflLimit, 1)} mm
            </span>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Metric pequeño (icono + label + valor) usado en el grid de la card.
// ─────────────────────────────────────────────────────────────────────────────

interface MetricProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function Metric({ icon, label, value }: MetricProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        fontSize: '0.78rem',
        color: 'var(--text-secondary)',
        minWidth: 0,
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 18,
          height: 18,
          borderRadius: 4,
          background: 'var(--primary-glow)',
          color: 'var(--primary)',
          flexShrink: 0,
        }}
      >
        {icon}
      </span>
      <span style={{ minWidth: 56 }}>{label}</span>
      <span
        style={{
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          fontWeight: 600,
          color: 'var(--text-primary)',
          marginLeft: 'auto',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </span>
    </div>
  );
}
