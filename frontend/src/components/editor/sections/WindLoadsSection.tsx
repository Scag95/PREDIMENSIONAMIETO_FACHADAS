/**
 * WindLoadsSection — parámetros de viento y cargas según CTE.
 *
 * Acuerdos del proyecto:
 *  - Zona eólica editable (A / B / C) — afecta a qb.
 *  - Aspereza I‥V editable — afecta al Ce.
 *  - Cp fijo = 1.2 (zona de presión A en fachadas, CTE DB-SE-AE).
 *  - Cargas adicionales por defecto 62 kg/m², editable.
 *  - Flecha admisible L/200 fija (informativa).
 *  - Clase de servicio fija a 2 (informativa).
 *
 * El cálculo de qe a la altura del panel se hace fuera, en la vista, usando
 * `windAtHeight` de `lib/wind.ts` y el campo `buildingHeight` del estado.
 */

import { useMemo } from 'react';

import { Field, NumberInput, Select } from '../../ui';
import { SectionHeader } from '../SectionHeader';
import {
  ASPEREZA_LABEL,
  DEFAULT_DEFLECTION_LIMIT_DENOM,
  FIXED_SERVICE_CLASS,
  QB_BY_ZONE,
  windAtHeight,
} from '../../../lib/wind';
import type { TerrainCategory, WindZone } from '../../../types';

export interface WindLoadsState {
  zone: WindZone;
  terrain: TerrainCategory;
  cp: number;
  additionalDeadLoad: number;
}

export interface WindLoadsSectionProps {
  state: WindLoadsState;
  buildingHeight: number;
  onChange: (patch: Partial<WindLoadsState>) => void;
}

const WIND_ZONE_OPTIONS: { value: WindZone; label: string; sub: string }[] = [
  { value: 'A', label: 'Zona A', sub: `qb = ${QB_BY_ZONE.A} kN/m²` },
  { value: 'B', label: 'Zona B', sub: `qb = ${QB_BY_ZONE.B} kN/m²` },
  { value: 'C', label: 'Zona C', sub: `qb = ${QB_BY_ZONE.C} kN/m²` },
];

export function WindLoadsSection({
  state,
  buildingHeight,
  onChange,
}: WindLoadsSectionProps) {
  // Mostrar al usuario una pista de qe al máximo (worst-case en la coronación
  // del edificio) para que entienda el impacto visual de la aspereza.
  const qeMax = useMemo(
    () =>
      windAtHeight(
        {
          zone: state.zone,
          terrain: state.terrain,
          cp: state.cp,
          buildingHeight,
        },
        buildingHeight,
      ).qe,
    [state.zone, state.terrain, state.cp, buildingHeight],
  );

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <SectionHeader title="Viento y cargas" hint="CTE DB-SE-AE" />

      <Field label="Zona eólica" hint="Presión dinámica del CTE">
        {(id) => (
          <Select
            id={id}
            value={state.zone}
            onChange={(e) =>
              onChange({ zone: e.target.value as WindZone })
            }
            options={WIND_ZONE_OPTIONS.map((o) => ({
              value: o.value,
              label: `${o.label}  ·  ${o.sub}`,
            }))}
          />
        )}
      </Field>

      <Field label="Grado de aspereza" hint="Entorno del edificio">
        {(id) => (
          <Select
            id={id}
            value={state.terrain}
            onChange={(e) =>
              onChange({ terrain: e.target.value as TerrainCategory })
            }
            options={(Object.keys(ASPEREZA_LABEL) as TerrainCategory[]).map((t) => ({
              value: t,
              label: ASPEREZA_LABEL[t],
            }))}
          />
        )}
      </Field>

      <Field label="Coef. de presión Cp" hint="Zona de presión A en fachadas" locked>
        {(id) => (
          <NumberInput
            id={id}
            value={state.cp}
            onChange={() => undefined}
            min={0.3}
            max={1.5}
            step={0.05}
            locked
          />
        )}
      </Field>

      <Field label="Cargas adicionales" hint="Peso muerto del cerramiento">
        {(id) => (
          <NumberInput
            id={id}
            value={state.additionalDeadLoad}
            onChange={(v) => onChange({ additionalDeadLoad: v })}
            min={0}
            max={300}
            step={1}
            unit="kg/m²"
          />
        )}
      </Field>

      {/* Valores fijos informativos */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          marginTop: 4,
        }}
      >
        <FixedInfo label="Flecha admisible" value={`L/${DEFAULT_DEFLECTION_LIMIT_DENOM}`} />
        <FixedInfo label="Clase de servicio" value={String(FIXED_SERVICE_CLASS)} />
      </div>

      {/* Preview de qe — ayuda al usuario a entender el peso de aspereza/Cp */}
      <div
        style={{
          marginTop: 4,
          padding: '0.55rem 0.7rem',
          background: 'var(--primary-glow)',
          border: '1px solid rgba(36, 64, 40, 0.16)',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
        aria-live="polite"
      >
        <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
          Presión qe en coronación
        </span>
        <span
          style={{
            fontSize: '0.85rem',
            fontWeight: 700,
            color: 'var(--primary)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {qeMax.toFixed(3)} kN/m²
        </span>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface FixedInfoProps {
  label: string;
  value: string;
}

function FixedInfo({ label, value }: FixedInfoProps) {
  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-card)',
        borderRadius: 8,
        padding: '0.45rem 0.6rem',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        opacity: 0.85,
      }}
    >
      <span
        style={{
          fontSize: '0.65rem',
          letterSpacing: 0.8,
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          fontWeight: 600,
        }}
      >
        🔒 {label}
      </span>
      <span
        style={{
          fontSize: '0.85rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </span>
    </div>
  );
}
