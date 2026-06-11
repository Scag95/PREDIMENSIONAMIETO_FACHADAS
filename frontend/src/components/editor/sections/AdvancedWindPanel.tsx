/**
 * AdvancedWindPanel — desglose detallado del cálculo de viento.
 *
 * Se muestra inline debajo del selector de zona de fachada al activar el
 * botón "Detalles avanzados de viento". No tiene estado propio — recibe la
 * configuración activa por props y la presenta. Compuesto de tres bloques:
 *
 *   1. Resumen formulado: qe = qb · c_r · ce · cp, con los 4 valores actuales.
 *   2. Tabla altitud × zona: H(m) | Zona A | Zona B | Zona C | Zona D (en kN/m²),
 *      con la fila correspondiente a la coronación resaltada y un botón para
 *      copiar la tabla al portapapeles en formato TSV.
 *   3. Notas breves sobre cómo se obtienen qb (zona), c_r (período),
 *      ce (aspereza + altura) y cp (zona de fachada).
 */

import { useMemo, useState } from 'react';

import {
  buildWindAltitudeTable,
  windAtHeight,
  CP_BY_FACADE_ZONE,
  CP_SIGN_BY_FACADE_ZONE,
  RETURN_PERIOD_CR,
  QB_BY_ZONE,
  ASPEREZA,
} from '../../../lib/wind';
import type {
  ReturnPeriod,
  TerrainCategory,
  WindFacadeZone,
  WindZone,
} from '../../../types';

export interface AdvancedWindPanelProps {
  zone: WindZone;
  terrain: TerrainCategory;
  facadeZone: WindFacadeZone;
  returnPeriod: ReturnPeriod;
  buildingHeight: number;
}

const FACADE_ZONES: WindFacadeZone[] = ['A', 'B', 'C', 'D'];

export function AdvancedWindPanel({
  zone,
  terrain,
  facadeZone,
  returnPeriod,
  buildingHeight,
}: AdvancedWindPanelProps) {
  const top = useMemo(
    () =>
      windAtHeight(
        { zone, terrain, facadeZone, returnPeriod, cp: 1.0, buildingHeight },
        buildingHeight,
      ),
    [zone, terrain, facadeZone, returnPeriod, buildingHeight],
  );

  const rows = useMemo(
    () =>
      buildWindAltitudeTable({
        zone,
        terrain,
        returnPeriod,
        buildingHeight,
        heights: [3, 6, 9, 12, 15, 18, 21, 24, 30, 36, 45]
          .filter((h) => h <= buildingHeight),
      }),
    [zone, terrain, returnPeriod, buildingHeight],
  );

  const [copied, setCopied] = useState(false);

  function copyTable() {
    const header = ['H(m)', 'Zona A', 'Zona B', 'Zona C', 'Zona D'].join('\t');
    const body = rows
      .map(
        (r) =>
          `${r.h.toFixed(1)}\t${r.qe.A.toFixed(3)}\t${r.qe.B.toFixed(3)}\t${r.qe.C.toFixed(3)}\t${r.qe.D.toFixed(3)}`,
      )
      .join('\n');
    const text = `${header}\n${body}\n`;
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      },
      () => {
        setCopied(false);
      },
    );
  }

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-card)',
        borderLeft: '3px solid var(--primary)',
        borderRadius: 10,
        padding: '0.75rem 0.85rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      <FormulaBreakdown
        zone={zone}
        terrain={terrain}
        facadeZone={facadeZone}
        returnPeriod={returnPeriod}
        ce={top.ce}
        buildingHeight={buildingHeight}
      />

      <AltitudeTable
        rows={rows}
        buildingHeight={buildingHeight}
        facadeZone={facadeZone}
        onCopy={copyTable}
        copied={copied}
      />

      <Notes
        zone={zone}
        terrain={terrain}
        returnPeriod={returnPeriod}
        facadeZone={facadeZone}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface FormulaBreakdownProps {
  zone: WindZone;
  terrain: TerrainCategory;
  facadeZone: WindFacadeZone;
  returnPeriod: ReturnPeriod;
  ce: number;
  buildingHeight: number;
}

function FormulaBreakdown({
  zone,
  terrain,
  facadeZone,
  returnPeriod,
  ce,
  buildingHeight,
}: FormulaBreakdownProps) {
  const qb = QB_BY_ZONE[zone];
  const cr = RETURN_PERIOD_CR[returnPeriod];
  const cp = CP_BY_FACADE_ZONE[facadeZone];
  const sign = CP_SIGN_BY_FACADE_ZONE[facadeZone];
  const cpDisplay = `${sign < 0 ? '−' : '+'}${cp.toFixed(2)}`;
  const qeTop = qb * cr * ce * cp;
  return (
    <div>
      <h4 style={breakdownTitle}>Desglose qe en coronación (h = {buildingHeight.toFixed(1)} m)</h4>
      <div style={formulaRow}>
        <strong style={{ color: 'var(--primary)' }}>qe = </strong>
        <Term label="qb" value={`${qb.toFixed(2)}`} subtitle={`zona ${zone}`} />
        <Op>·</Op>
        <Term label="c_r" value={cr.toFixed(2)} subtitle={`T=${returnPeriod}`} />
        <Op>·</Op>
        <Term label="ce" value={ce.toFixed(2)} subtitle={`asp. ${terrain}`} />
        <Op>·</Op>
        <Term label="cp" value={cpDisplay} subtitle={`zona ${facadeZone}`} />
      </div>
      <div style={resultRow}>
        <span>= </span>
        <span style={resultValue}>
          {qeTop.toFixed(3)} <small>kN/m²</small>
        </span>
      </div>
    </div>
  );
}

const breakdownTitle = {
  fontSize: 11,
  fontWeight: 700,
  color: 'var(--primary)',
  textTransform: 'uppercase' as const,
  letterSpacing: 0.6,
  marginBottom: 6,
};

const formulaRow = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap' as const,
  gap: 4,
  padding: '0.45rem 0.55rem',
  background: 'var(--surface-2)',
  border: '1px solid var(--border-card)',
  borderRadius: 6,
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
  fontSize: 12,
  fontVariantNumeric: 'tabular-nums' as const,
};

const resultRow = {
  marginTop: 5,
  fontSize: 12,
  color: 'var(--text-secondary)',
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
  fontVariantNumeric: 'tabular-nums' as const,
  display: 'flex',
  alignItems: 'baseline',
  flexWrap: 'wrap' as const,
};

const resultValue = {
  fontWeight: 700,
  color: 'var(--primary)',
  fontSize: 14,
};

// ─────────────────────────────────────────────────────────────────────────────

function Term({
  label,
  value,
  subtitle,
}: {
  label: string;
  value: string;
  subtitle?: string;
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '2px 6px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-card)',
        borderRadius: 4,
        gap: 1,
      }}
      title={subtitle}
    >
      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
        {value}
      </span>
      <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>{label}</span>
    </span>
  );
}

function Op({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ color: 'var(--text-muted)', padding: '0 2px' }}>{children}</span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface AltitudeTableProps {
  rows: ReturnType<typeof buildWindAltitudeTable>;
  buildingHeight: number;
  facadeZone: WindFacadeZone;
  onCopy: () => void;
  copied: boolean;
}

function AltitudeTable({
  rows,
  buildingHeight,
  facadeZone,
  onCopy,
  copied,
}: AltitudeTableProps) {
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 6,
        }}
      >
        <h4 style={breakdownTitle}>qe por altura × zona de fachada (kN/m²)</h4>
        <button
          type="button"
          onClick={onCopy}
          style={{
            fontSize: 10,
            fontWeight: 600,
            padding: '3px 8px',
            background: copied ? 'var(--success-glow)' : 'var(--bg-card)',
            border: `1px solid ${copied ? 'var(--success)' : 'var(--border-card)'}`,
            color: copied ? 'var(--success)' : 'var(--text-secondary)',
            borderRadius: 4,
            cursor: 'pointer',
            letterSpacing: 0.3,
          }}
        >
          {copied ? '✓ Copiada' : 'Copiar tabla'}
        </button>
      </div>
      <div
        style={{
          maxHeight: 220,
          overflow: 'auto',
          border: '1px solid var(--border-card)',
          borderRadius: 6,
          background: 'var(--bg-card)',
        }}
      >
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            fontSize: 11,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <thead>
            <tr>
              <Th>H (m)</Th>
              {FACADE_ZONES.map((z) => (
                <Th key={z} highlighted={z === facadeZone}>
                  Zona {z}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isTop = Math.abs(r.h - buildingHeight) < 0.05;
              return (
                <tr
                  key={r.h.toFixed(2)}
                  style={{
                    background: isTop ? 'var(--primary-glow)' : 'transparent',
                  }}
                >
                  <Td
                    bold={isTop}
                    primary={isTop}
                    style={{ textAlign: 'left' as const }}
                  >
                    {r.h.toFixed(1)}{isTop ? ' ▸' : ''}
                  </Td>
                  {FACADE_ZONES.map((z) => (
                    <Td
                      key={z}
                      bold={isTop || z === facadeZone}
                      primary={z === facadeZone}
                    >
                      {r.qe[z].toFixed(3)}
                    </Td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div
        style={{
          fontSize: 10,
          color: 'var(--text-muted)',
          marginTop: 5,
          lineHeight: 1.4,
        }}
      >
        ▸ Fila resaltada = altura de coronación ({buildingHeight.toFixed(1)} m).
        Columna resaltada = zona de fachada seleccionada.
      </div>
    </div>
  );
}

function Th({
  children,
  highlighted,
}: {
  children: React.ReactNode;
  highlighted?: boolean;
}) {
  return (
    <th
      style={{
        padding: '5px 8px',
        textAlign: 'right',
        fontWeight: 700,
        fontSize: 10,
        color: highlighted ? 'var(--primary)' : 'var(--text-muted)',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        borderBottom: '1px solid var(--border-card)',
        background: highlighted ? 'var(--primary-glow)' : 'var(--surface-2)',
        position: 'sticky',
        top: 0,
      }}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  bold,
  primary,
  style,
}: {
  children: React.ReactNode;
  bold?: boolean;
  primary?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <td
      style={{
        padding: '4px 8px',
        textAlign: 'right',
        color: primary ? 'var(--primary)' : 'var(--text-primary)',
        fontWeight: bold ? 700 : 500,
        borderBottom: '1px solid var(--border-card)',
        ...style,
      }}
    >
      {children}
    </td>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface NotesProps {
  zone: WindZone;
  terrain: TerrainCategory;
  returnPeriod: ReturnPeriod;
  facadeZone: WindFacadeZone;
}

function Notes({ zone, terrain, returnPeriod, facadeZone }: NotesProps) {
  const asp = ASPEREZA[terrain];
  const cpSign = CP_SIGN_BY_FACADE_ZONE[facadeZone];
  return (
    <div
      style={{
        fontSize: 10.5,
        color: 'var(--text-muted)',
        background: 'var(--surface-2)',
        border: '1px dashed var(--border-card)',
        borderRadius: 6,
        padding: '0.5rem 0.6rem',
        lineHeight: 1.45,
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
      }}
    >
      <NoteLine
        label={`qb (zona ${zone})`}
        value={`${QB_BY_ZONE[zone]} kN/m²`}
        hint="CTE DB-SE-AE tabla D.1"
      />
      <NoteLine
        label={`c_r (T = ${returnPeriod} años)`}
        value={RETURN_PERIOD_CR[returnPeriod].toFixed(2)}
        hint="Nota 3.3.2"
      />
      <NoteLine
        label={`ce (asp. ${terrain})`}
        value={`k=${asp.k}, z₀=${asp.z0} m, zmin=${asp.zmin} m`}
        hint="CTE DB-SE-AE tabla 3.4"
      />
      <NoteLine
        label={`cp (zona ${facadeZone})`}
        value={`${cpSign < 0 ? '−' : '+'}${CP_BY_FACADE_ZONE[facadeZone].toFixed(2)} ${cpSign < 0 ? '(succión)' : '(presión)'}`}
        hint="CTE DB-SE-AE tabla D.3"
      />
    </div>
  );
}

function NoteLine({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 4,
        flexWrap: 'wrap',
      }}
    >
      <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{label}:</span>
      <span
        style={{
          color: 'var(--text-primary)',
          fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </span>
      <span style={{ marginLeft: 'auto', fontSize: 9, opacity: 0.7 }}>{hint}</span>
    </div>
  );
}
