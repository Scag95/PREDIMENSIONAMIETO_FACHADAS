/**
 * WindLoadsSection — parámetros de viento y cargas según CTE DB-SE-AE.
 *
 * Acuerdos del proyecto:
 *  - Zona eólica editable (A / B / C) — afecta a qb.
 *  - Aspereza I‥V editable — afecta al Ce.
 *  - Zona de presión en fachada A/B/C/D — determina Cp (1.20, 0.80, 0.50, 0.70).
 *  - Período de retorno editable (T=50 ó T=100, por defecto 100) — afecta c_r.
 *  - Cargas adicionales por defecto 62 kg/m², editable.
 *  - Flecha admisible L/200 fija (informativa).
 *  - Clase de servicio fija a 2 (informativa).
 *
 * Fórmula del viento:    qe = qb · c_r · ce · cp [kN/m²]
 *
 * El panel "Avanzado" muestra el desglose detallado y la tabla de qe por
 * altura × zona de fachada (A/B/C/D).
 */

import { useMemo, useState } from 'react';

import { Field, NumberInput, Select } from '../../ui';
import { SectionHeader } from '../SectionHeader';
import {
  ASPEREZA_LABEL,
  CP_BY_FACADE_ZONE,
  CP_SIGN_BY_FACADE_ZONE,
  DEFAULT_DEFLECTION_LIMIT_DENOM,
  FIXED_SERVICE_CLASS,
  QB_BY_ZONE,
  RETURN_PERIOD_CR,
  windAtHeight,
} from '../../../lib/wind';
import type {
  ReturnPeriod,
  TerrainCategory,
  WindFacadeZone,
  WindZone,
} from '../../../types';
import { AdvancedWindPanel } from './AdvancedWindPanel';

export interface WindLoadsState {
  zone: WindZone;
  terrain: TerrainCategory;
  cp: number;
  facadeZone: WindFacadeZone;
  returnPeriod: ReturnPeriod;
  additionalDeadLoad: number;
}

export interface WindLoadsSectionProps {
  state: WindLoadsState;
  buildingHeight: number;
  onChange: (patch: Partial<WindLoadsState>) => void;
}

const WIND_ZONE_OPTIONS: { value: WindZone; label: string }[] = [
  { value: 'A', label: `Zona A  ·  qb = ${QB_BY_ZONE.A} kN/m²` },
  { value: 'B', label: `Zona B  ·  qb = ${QB_BY_ZONE.B} kN/m²` },
  { value: 'C', label: `Zona C  ·  qb = ${QB_BY_ZONE.C} kN/m²` },
];

const RETURN_PERIOD_OPTIONS: { value: string; label: string }[] = [
  { value: '50', label: `T = 50 años  ·  c_r = ${RETURN_PERIOD_CR[50].toFixed(2)}` },
  { value: '100', label: `T = 100 años  ·  c_r = ${RETURN_PERIOD_CR[100].toFixed(2)}` },
  { value: '200', label: `T = 200 años  ·  c_r = ${RETURN_PERIOD_CR[200].toFixed(2)}` },
  { value: '500', label: `T = 500 años  ·  c_r = ${RETURN_PERIOD_CR[500].toFixed(2)}` },
];

const FACADE_ZONE_OPTIONS: WindFacadeZone[] = ['A', 'B', 'C', 'D'];

export function WindLoadsSection({
  state,
  buildingHeight,
  onChange,
}: WindLoadsSectionProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  // Pista de qe en coronación con la configuración activa.
  const qeMax = useMemo(
    () =>
      windAtHeight(
        {
          zone: state.zone,
          terrain: state.terrain,
          cp: state.cp,
          facadeZone: state.facadeZone,
          returnPeriod: state.returnPeriod,
          buildingHeight,
        },
        buildingHeight,
      ).qe,
    [
      state.zone,
      state.terrain,
      state.cp,
      state.facadeZone,
      state.returnPeriod,
      buildingHeight,
    ],
  );

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <SectionHeader title="Viento y cargas" hint="CTE DB-SE-AE" />

      <Field label="Zona eólica" hint="Presión dinámica básica qb">
        {(id) => (
          <Select
            id={id}
            value={state.zone}
            onChange={(e) => onChange({ zone: e.target.value as WindZone })}
            options={WIND_ZONE_OPTIONS}
          />
        )}
      </Field>

      <Field label="Período de retorno" hint="Multiplica qb por c_r">
        {(id) => (
          <Select
            id={id}
            value={String(state.returnPeriod)}
            onChange={(e) =>
              onChange({ returnPeriod: Number(e.target.value) as ReturnPeriod })
            }
            options={RETURN_PERIOD_OPTIONS}
          />
        )}
      </Field>

      <Field label="Grado de aspereza" hint="Entorno del edificio (afecta ce)">
        {(id) => (
          <Select
            id={id}
            value={state.terrain}
            onChange={(e) =>
              onChange({ terrain: e.target.value as TerrainCategory })
            }
            options={(Object.keys(ASPEREZA_LABEL) as TerrainCategory[]).map(
              (t) => ({ value: t, label: ASPEREZA_LABEL[t] }),
            )}
          />
        )}
      </Field>

      <Field label="Zona de presión en fachada" hint="Coeficiente Cp">
        {() => (
          <CpZoneSelector
            value={state.facadeZone}
            onChange={(facadeZone) =>
              onChange({ facadeZone, cp: CP_BY_FACADE_ZONE[facadeZone] })
            }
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

      <QePreview value={qeMax} />

      <button
        type="button"
        onClick={() => setAdvancedOpen((prev) => !prev)}
        aria-expanded={advancedOpen}
        style={{
          marginTop: 4,
          padding: '0.55rem 0.7rem',
          background: advancedOpen ? 'var(--primary-glow)' : 'transparent',
          border: `1px solid ${advancedOpen ? 'var(--primary)' : 'var(--border-card)'}`,
          color: advancedOpen ? 'var(--primary)' : 'var(--text-secondary)',
          borderRadius: 8,
          fontSize: '0.78rem',
          fontWeight: 600,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          width: '100%',
        }}
      >
        <span>
          {advancedOpen ? '▾' : '▸'}  Detalles avanzados de viento
        </span>
        <span style={{ fontSize: '0.7rem', fontWeight: 500, opacity: 0.8 }}>
          qb · c_r · ce · cp
        </span>
      </button>

      {advancedOpen && (
        <AdvancedWindPanel
          zone={state.zone}
          terrain={state.terrain}
          facadeZone={state.facadeZone}
          returnPeriod={state.returnPeriod}
          buildingHeight={buildingHeight}
        />
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface CpZoneSelectorProps {
  value: WindFacadeZone;
  onChange: (next: WindFacadeZone) => void;
}

function CpZoneSelector({ value, onChange }: CpZoneSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Zona de presión en fachada"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 4,
      }}
    >
      {FACADE_ZONE_OPTIONS.map((zone) => {
        const active = zone === value;
        const cp = CP_BY_FACADE_ZONE[zone];
        const sign = CP_SIGN_BY_FACADE_ZONE[zone];
        const display = sign < 0 ? `−${cp.toFixed(2)}` : `+${cp.toFixed(2)}`;
        return (
          <button
            key={zone}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(zone)}
            style={{
              padding: '0.45rem 0',
              fontSize: '0.85rem',
              fontWeight: 700,
              color: active ? '#fff' : 'var(--text-primary)',
              background: active ? 'var(--primary)' : 'var(--bg-card)',
              border: `1px solid ${active ? 'var(--primary)' : 'var(--border-card)'}`,
              borderRadius: 6,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              transition: 'all 0.12s ease',
            }}
          >
            <span style={{ letterSpacing: 0.4 }}>{zone}</span>
            <span
              style={{
                fontSize: '0.62rem',
                fontWeight: 500,
                fontVariantNumeric: 'tabular-nums',
                opacity: active ? 0.9 : 0.65,
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
              }}
            >
              {display}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface QePreviewProps {
  value: number;
}

function QePreview({ value }: QePreviewProps) {
  return (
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
      <span
        style={{
          fontSize: '0.72rem',
          color: 'var(--text-secondary)',
          fontWeight: 500,
        }}
      >
        Presión qe en coronación
      </span>
      <span
        style={{
          fontSize: '0.85rem',
          fontWeight: 700,
          color: 'var(--primary)',
          fontVariantNumeric: 'tabular-nums',
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
        }}
      >
        {value.toFixed(3)} kN/m²
      </span>
    </div>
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
