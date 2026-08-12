/**
 * AdvancedWindPanel — desglose detallado del cálculo de viento.
 *
 * Estructura (igual que wireframe v4):
 *
 *   1. Hero qe       — qe = qb · c_r · ce · cp con valor grande.
 *   2. qb card       — selector de zona (A/B/C) + período de retorno (T=50..500).
 *   3. ce card       — selector de aspereza (I..V) + mini tabla altitud × aspereza.
 *   4. cp card       — selector de zona de fachada (A/B/C/D).
 *   5. Perfil SVG    — perfil de presión qe(z) con barras por altura.
 *   6. Tabla copiable — H(m) × Zona A/B/C/D en kN/m², con botón copiar TSV.
 *
 * Los selectores son **interactivos** y propagan cambios al estado del editor
 * a través de las callbacks `on*Change`. Si no se proporcionan callbacks,
 * el panel se renderiza en modo solo-lectura.
 */

import { useMemo, useState } from 'react';

import {
  buildCeMiniTable,
  buildWindAltitudeTable,
  windAtHeight,
  CP_BY_FACADE_ZONE,
  CP_SIGN_BY_FACADE_ZONE,
  FACADE_ZONE_LABEL,
  QB_BY_ZONE,
  RETURN_PERIOD_CR,
  VBO_BY_ZONE,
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
  /** Callbacks opcionales para hacer los selectores interactivos. */
  onZoneChange?: (zone: WindZone) => void;
  onTerrainChange?: (terrain: TerrainCategory) => void;
  onFacadeZoneChange?: (facadeZone: WindFacadeZone) => void;
  onReturnPeriodChange?: (period: ReturnPeriod) => void;
}

const FACADE_ZONES: WindFacadeZone[] = ['A', 'B', 'C', 'D'];
const TERRAIN_KEYS: TerrainCategory[] = ['I', 'II', 'III', 'IV', 'V'];
const RETURN_PERIODS: ReturnPeriod[] = [50, 100, 200, 500];
const WIND_ZONES: WindZone[] = ['A', 'B', 'C'];

const TERRAIN_SHORT: Record<TerrainCategory, string> = {
  I: 'mar / lago',
  II: 'campo abierto',
  III: 'rural accident.',
  IV: 'urbana',
  V: 'gran ciudad',
};

export function AdvancedWindPanel({
  zone,
  terrain,
  facadeZone,
  returnPeriod,
  buildingHeight,
  onZoneChange,
  onTerrainChange,
  onFacadeZoneChange,
  onReturnPeriodChange,
}: AdvancedWindPanelProps) {
  const top = useMemo(
    () =>
      windAtHeight(
        { zone, terrain, facadeZone, returnPeriod, cp: 1.0, buildingHeight },
        buildingHeight,
      ),
    [zone, terrain, facadeZone, returnPeriod, buildingHeight],
  );

  const altRows = useMemo(() => {
    const rows = buildWindAltitudeTable({
      zone,
      terrain,
      returnPeriod,
      buildingHeight,
      heights: [3, 6, 9, 12, 15, 18, 21, 24, 30, 36, 45]
        .filter((h) => h <= buildingHeight),
    });
    if (rows.length === 0) return rows;
    // CTE DB-SE-AE §3.3.3 D.3: para z ≤ Z, ce = ce(Z) es constante.
    // Prependemos un nodo sintético en h=0 con qe = qe(Z) para que el
    // perfil de presión arranque desde el suelo con el valor correcto,
    // en lugar de saltar desde el origen del gráfico hasta el primer
    // nodo de la tabla (que puede estar por encima de Z).
    const ground = windAtHeight(
      { zone, terrain, returnPeriod, cp: 1.0, buildingHeight },
      0,
    );
    const groundQe: Record<WindFacadeZone, number> = {
      A: ground.qb * ground.cr * ground.ce * CP_BY_FACADE_ZONE.A,
      B: ground.qb * ground.cr * ground.ce * CP_BY_FACADE_ZONE.B,
      C: ground.qb * ground.cr * ground.ce * CP_BY_FACADE_ZONE.C,
      D: ground.qb * ground.cr * ground.ce * CP_BY_FACADE_ZONE.D,
    };
    return [{ h: 0, ce: ground.ce, qe: groundQe }, ...rows];
  }, [zone, terrain, returnPeriod, buildingHeight]);

  const ceTable = useMemo(
    () => buildCeMiniTable([3, 6, 9, 15, 24, 45]),
    [],
  );

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(12, 1fr)',
        gap: 12,
      }}
    >
      <div style={{ gridColumn: 'span 12' }}>
        <HeroCard
          zone={zone}
          terrain={terrain}
          facadeZone={facadeZone}
          returnPeriod={returnPeriod}
          ce={top.ce}
          qe={top.qe}
          buildingHeight={buildingHeight}
        />
      </div>

      <div style={{ gridColumn: 'span 6' }}>
        <QbCard
          zone={zone}
          returnPeriod={returnPeriod}
          onZoneChange={onZoneChange}
          onReturnPeriodChange={onReturnPeriodChange}
        />
      </div>

      <div style={{ gridColumn: 'span 6' }}>
        <CeCard
          terrain={terrain}
          buildingHeight={buildingHeight}
          ce={top.ce}
          ceTable={ceTable}
          onTerrainChange={onTerrainChange}
        />
      </div>

      <div style={{ gridColumn: 'span 6' }}>
        <CpCard
          facadeZone={facadeZone}
          onFacadeZoneChange={onFacadeZoneChange}
        />
      </div>

      <div style={{ gridColumn: 'span 6' }}>
        <ProfileCard
          rows={altRows}
          facadeZone={facadeZone}
          buildingHeight={buildingHeight}
        />
      </div>

      <div style={{ gridColumn: 'span 12' }}>
        <AltitudeTable
          rows={altRows}
          buildingHeight={buildingHeight}
          facadeZone={facadeZone}
        />
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Hero card — fórmula + valor grande
// ─────────────────────────────────────────────────────────────────────────────

interface HeroCardProps {
  zone: WindZone;
  terrain: TerrainCategory;
  facadeZone: WindFacadeZone;
  returnPeriod: ReturnPeriod;
  ce: number;
  qe: number;
  buildingHeight: number;
}

function HeroCard({
  zone,
  terrain,
  facadeZone,
  returnPeriod,
  ce,
  qe,
  buildingHeight,
}: HeroCardProps) {
  const qb = QB_BY_ZONE[zone];
  const cr = RETURN_PERIOD_CR[returnPeriod];
  const cp = CP_BY_FACADE_ZONE[facadeZone];
  const sign = CP_SIGN_BY_FACADE_ZONE[facadeZone];
  const cpDisplay = `${sign < 0 ? '−' : '+'}${cp.toFixed(2)}`;

  return (
    <div
      style={{
        ...cardStyle,
        background:
          'linear-gradient(135deg, var(--primary-glow) 0%, var(--bg-card) 100%)',
        borderColor: 'rgba(36, 64, 40, 0.22)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <h4 style={cardTitle}>Presión estática qe</h4>
        <span style={cardRef}>
          Coronación h = <strong>{buildingHeight.toFixed(1)} m</strong> · Zona{' '}
          <strong>{zone}</strong> · T={returnPeriod} a · Asp. {terrain} · Cp{' '}
          <strong>{facadeZone}</strong>
        </span>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 24,
        }}
      >
        <div
          style={{
            fontSize: 38,
            fontWeight: 700,
            color: 'var(--primary)',
            letterSpacing: -1,
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            lineHeight: 1,
          }}
        >
          {qe.toFixed(3)}
          <small
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
              fontWeight: 500,
              marginLeft: 6,
            }}
          >
            kN/m²
          </small>
        </div>
        <div
          style={{
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            fontSize: 13,
            color: 'var(--text-secondary)',
          }}
        >
          <span style={{ color: 'var(--primary)', fontWeight: 700 }}>qe = </span>
          <Term value={qb.toFixed(2)} label="qb" />
          <Op>·</Op>
          <Term value={cr.toFixed(2)} label="c_r" />
          <Op>·</Op>
          <Term value={ce.toFixed(2)} label="ce" />
          <Op>·</Op>
          <Term value={cpDisplay} label="cp" />
        </div>
      </div>
    </div>
  );
}

function Term({ value, label }: { value: string; label: string }) {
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
        margin: '0 1px',
      }}
    >
      <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
        {value}
      </span>
      <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>{label}</span>
    </span>
  );
}

function Op({ children }: { children: React.ReactNode }) {
  return (
    <span style={{ color: 'var(--text-muted)', padding: '0 4px' }}>
      {children}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// qb card — zona eólica + período de retorno
// ─────────────────────────────────────────────────────────────────────────────

interface QbCardProps {
  zone: WindZone;
  returnPeriod: ReturnPeriod;
  onZoneChange?: (zone: WindZone) => void;
  onReturnPeriodChange?: (period: ReturnPeriod) => void;
}

function QbCard({
  zone,
  returnPeriod,
  onZoneChange,
  onReturnPeriodChange,
}: QbCardProps) {
  const qb = QB_BY_ZONE[zone];
  const cr = RETURN_PERIOD_CR[returnPeriod];
  return (
    <div style={cardStyle}>
      <div style={cardTitleRow}>
        <h4 style={cardTitle}>1 · Presión dinámica qb</h4>
        <span style={cardRef}>
          CTE DB-SE-AE <strong>3.3.2</strong>
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <div style={controlLabel}>
            Zona eólica del CTE
            <span style={controlRef}>tabla D.1</span>
          </div>
          <div role="radiogroup" aria-label="Zona eólica" style={segmented}>
            {WIND_ZONES.map((z) => (
              <SegBtn
                key={z}
                active={z === zone}
                onClick={() => onZoneChange?.(z)}
                disabled={onZoneChange == null}
              >
                Zona {z}
                <span style={segSub}>
                  v_b,0 = {VBO_BY_ZONE[z]} m/s
                </span>
              </SegBtn>
            ))}
          </div>
        </div>

        <div>
          <div style={controlLabel}>
            Período de retorno
            <span style={controlRef}>Nota 3.3.2</span>
          </div>
          <div role="radiogroup" aria-label="Período de retorno" style={segmented}>
            {RETURN_PERIODS.map((t) => (
              <SegBtn
                key={t}
                active={t === returnPeriod}
                onClick={() => onReturnPeriodChange?.(t)}
                disabled={onReturnPeriodChange == null}
              >
                {t} años
                <span style={segSub}>c_r = {RETURN_PERIOD_CR[t].toFixed(2)}</span>
              </SegBtn>
            ))}
          </div>
        </div>

        <div style={formulaCell}>
          <span style={{ color: 'var(--primary)', fontWeight: 700 }}>qb · c_r = </span>
          <strong style={formulaValue}>
            {qb.toFixed(2)}
          </strong>
          <Op>·</Op>
          <strong style={formulaValue}>{cr.toFixed(2)}</strong>
          <Op>=</Op>
          <strong style={{ ...formulaValue, color: 'var(--primary)' }}>
            {(qb * cr).toFixed(3)} <small>kN/m²</small>
          </strong>
        </div>

        <div style={noteBox}>
          <strong>Nota T=100</strong>: LignumTech recomienda T=100 años para
          predimensionamiento. c_r se aplica multiplicando qb (no a qe completo).
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ce card — aspereza + mini tabla
// ─────────────────────────────────────────────────────────────────────────────

interface CeCardProps {
  terrain: TerrainCategory;
  buildingHeight: number;
  ce: number;
  ceTable: ReturnType<typeof buildCeMiniTable>;
  onTerrainChange?: (terrain: TerrainCategory) => void;
}

function CeCard({
  terrain,
  buildingHeight,
  ce,
  ceTable,
  onTerrainChange,
}: CeCardProps) {
  return (
    <div style={cardStyle}>
      <div style={cardTitleRow}>
        <h4 style={cardTitle}>2 · Coeficiente de exposición ce</h4>
        <span style={cardRef}>
          CTE DB-SE-AE <strong>3.3.3</strong>
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <div style={controlLabel}>
            Grado de aspereza del entorno
            <span style={controlRef}>tabla 3.4</span>
          </div>
          <div
            role="radiogroup"
            aria-label="Grado de aspereza"
            style={{ ...segmented, gap: 4 }}
          >
            {TERRAIN_KEYS.map((t) => (
              <SegBtn
                key={t}
                active={t === terrain}
                onClick={() => onTerrainChange?.(t)}
                disabled={onTerrainChange == null}
                style={{ flex: 1, padding: '6px 4px', minWidth: 0 }}
              >
                {t}
                <span style={segSub}>{TERRAIN_SHORT[t]}</span>
              </SegBtn>
            ))}
          </div>
        </div>

        <div style={formulaCell}>
          <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
            ce(h = {buildingHeight.toFixed(0)} m) ={' '}
          </span>
          <strong style={{ ...formulaValue, color: 'var(--primary)' }}>
            {ce.toFixed(2)}
          </strong>
        </div>

        <div>
          <div
            style={{
              fontSize: 10,
              color: 'var(--text-muted)',
              marginBottom: 4,
              letterSpacing: 0.4,
              textTransform: 'uppercase',
              fontWeight: 700,
            }}
          >
            ce(z) según altura y aspereza
          </div>
          <div
            style={{
              border: '1px solid var(--border-card)',
              borderRadius: 6,
              overflow: 'hidden',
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
                  {TERRAIN_KEYS.map((t) => (
                    <Th key={t} highlighted={t === terrain}>
                      {t}
                    </Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ceTable.map((row) => {
                  const isCurrentH =
                    Math.abs(row.h - buildingHeight) < 0.5 ||
                    (row.h === 45 && buildingHeight > 36);
                  return (
                    <tr
                      key={row.h}
                      style={{
                        background: isCurrentH
                          ? 'var(--secondary-glow)'
                          : 'transparent',
                      }}
                    >
                      <Td
                        bold={isCurrentH}
                        style={{ textAlign: 'left' as const }}
                      >
                        {row.h}
                        {isCurrentH ? ' ▸' : ''}
                      </Td>
                      {TERRAIN_KEYS.map((t) => (
                        <Td
                          key={t}
                          bold={isCurrentH || t === terrain}
                          primary={t === terrain}
                        >
                          {row.ce[t].toFixed(2)}
                        </Td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// cp card — zona de presión en fachada
// ─────────────────────────────────────────────────────────────────────────────

interface CpCardProps {
  facadeZone: WindFacadeZone;
  onFacadeZoneChange?: (zone: WindFacadeZone) => void;
}

function CpCard({ facadeZone, onFacadeZoneChange }: CpCardProps) {
  const cp = CP_BY_FACADE_ZONE[facadeZone];
  const sign = CP_SIGN_BY_FACADE_ZONE[facadeZone];
  const cpDisplay = `${sign < 0 ? '−' : '+'}${cp.toFixed(2)}`;
  return (
    <div style={cardStyle}>
      <div style={cardTitleRow}>
        <h4 style={cardTitle}>3 · Coeficiente de presión cp</h4>
        <span style={cardRef}>
          CTE DB-SE-AE <strong>tabla D.3</strong>
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <div style={controlLabel}>
            Zona de presión en fachada
            <span style={controlRef}>magnitud usada</span>
          </div>
          <div
            role="radiogroup"
            aria-label="Zona de presión en fachada"
            style={{ ...segmented, gap: 4 }}
          >
            {FACADE_ZONES.map((fz) => {
              const c = CP_BY_FACADE_ZONE[fz];
              const s = CP_SIGN_BY_FACADE_ZONE[fz];
              const disp = `${s < 0 ? '−' : '+'}${c.toFixed(2)}`;
              return (
                <SegBtn
                  key={fz}
                  active={fz === facadeZone}
                  onClick={() => onFacadeZoneChange?.(fz)}
                  disabled={onFacadeZoneChange == null}
                  style={{ flex: 1 }}
                >
                  {fz}
                  <span style={segSub}>{disp}</span>
                </SegBtn>
              );
            })}
          </div>
        </div>

        <div
          style={{
            ...formulaCell,
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 4,
          }}
        >
          <div>
            <span style={{ color: 'var(--primary)', fontWeight: 700 }}>
              cp (zona {facadeZone}) ={' '}
            </span>
            <strong
              style={{
                ...formulaValue,
                fontSize: 18,
                color: 'var(--primary)',
              }}
            >
              {cpDisplay}
            </strong>
          </div>
          <div
            style={{
              fontSize: 11,
              color: 'var(--text-secondary)',
              fontFamily: 'Outfit, sans-serif',
            }}
          >
            {FACADE_ZONE_LABEL[facadeZone]} — {sign < 0 ? 'succión' : 'presión'}
          </div>
        </div>

        <div style={noteBox}>
          <strong>Magnitud</strong>: el panel resiste succión y presión por
          igual, así que el cálculo usa |cp|. El signo se muestra para
          orientación. Para fachadas en Zona A se usa cp = 1.20.
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Profile SVG card — perfil de presión qe(z)
// ─────────────────────────────────────────────────────────────────────────────

interface ProfileCardProps {
  rows: ReturnType<typeof buildWindAltitudeTable>;
  facadeZone: WindFacadeZone;
  buildingHeight: number;
}

function ProfileCard({ rows, facadeZone, buildingHeight }: ProfileCardProps) {
  // La curva arranca en h=0 con qe=qe(Z) (constante por debajo de Z)
  // y crece logarítmicamente por encima. El origen (0,0) del gráfico
  // coincide con el primer nodo, por lo que no hay "salto" visual.
  const curvePoints = rows;

  // Altura sobre la que el usuario está haciendo hover; null si no hay
  // hover. Se usa para dibujar la guía horizontal y el tooltip con la
  // qe de la zona activa a esa altura.
  const [hoveredH, setHoveredH] = useState<number | null>(null);

  // Calculamos máximo del eje X considerando las 4 zonas
  const maxQe = useMemo(() => {
    let m = 0;
    for (const r of rows) {
      for (const fz of FACADE_ZONES) {
        if (r.qe[fz] > m) m = r.qe[fz];
      }
    }
    return Math.max(m, 0.001);
  }, [rows]);

  const padding = { top: 14, right: 14, bottom: 24, left: 38 };
  const width = 320;
  const height = 220;
  const innerW = width - padding.left - padding.right;
  const innerH = height - padding.top - padding.bottom;

  const xScale = (qe: number) => (qe / maxQe) * innerW;
  const yScale = (h: number) =>
    padding.top + innerH - (h / buildingHeight) * innerH;

  const colors: Record<WindFacadeZone, string> = {
    A: 'rgba(190, 18, 60, 0.85)',
    B: 'rgba(180, 83, 9, 0.85)',
    C: 'rgba(36, 64, 40, 0.85)',
    D: 'rgba(223, 156, 44, 0.85)',
  };
  const colorsSoft: Record<WindFacadeZone, string> = {
    A: 'rgba(190, 18, 60, 0.18)',
    B: 'rgba(180, 83, 9, 0.18)',
    C: 'rgba(36, 64, 40, 0.18)',
    D: 'rgba(223, 156, 44, 0.18)',
  };

  // Tick marks en altura — usamos las alturas reales de la tabla CTE
  // (3, 6, 9, 12, 15, 18, 21, 24, 30, 36, 45 m) para que coincidan
  // con los datos del gráfico.
  const heightTicks = curvePoints.map((r) => r.h);

  return (
    <div style={cardStyle}>
      <div style={cardTitleRow}>
        <h4 style={cardTitle}>4 · Perfil de presión en altura</h4>
        <span style={cardRef}>
          qe(z) para z = 0..{buildingHeight.toFixed(0)} m
        </span>
      </div>

      <div
        style={{
          background: 'var(--surface-2)',
          borderRadius: 8,
          padding: 12,
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          style={{ display: 'block', maxHeight: 240 }}
        >
          {/* Ejes */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={height - padding.bottom}
            stroke="var(--border-card)"
            strokeWidth={1}
          />
          <line
            x1={padding.left}
            y1={height - padding.bottom}
            x2={width - padding.right}
            y2={height - padding.bottom}
            stroke="var(--border-card)"
            strokeWidth={1}
          />

          {/* Ticks Y (altura) */}
          {heightTicks.map((h) => (
            <g key={h}>
              <line
                x1={padding.left - 4}
                y1={yScale(h)}
                x2={padding.left}
                y2={yScale(h)}
                stroke="var(--border-card)"
                strokeWidth={1}
              />
              <text
                x={padding.left - 6}
                y={yScale(h) + 3}
                fontSize={9}
                fill="var(--text-muted)"
                textAnchor="end"
                fontFamily="JetBrains Mono, ui-monospace, monospace"
              >
                {h.toFixed(0)}
              </text>
            </g>
          ))}
          <text
            x={4}
            y={padding.top - 2}
            fontSize={9}
            fill="var(--text-muted)"
            fontFamily="JetBrains Mono, ui-monospace, monospace"
          >
            h (m)
          </text>

          {/* Curvas por zona */}
          {FACADE_ZONES.map((fz) => {
            const isActive = fz === facadeZone;
            const points = curvePoints
              .map((r) => `${padding.left + xScale(r.qe[fz])},${yScale(r.h)}`)
              .join(' ');
            if (curvePoints.length < 2) return null;
            // área debajo — desde el eje X (h=0) hasta la curva
            const areaPath =
              `M ${padding.left},${yScale(0)} ` +
              curvePoints
                .map((r) => `L ${padding.left + xScale(r.qe[fz])},${yScale(r.h)}`)
                .join(' ') +
              ` L ${padding.left},${yScale(curvePoints[curvePoints.length - 1].h)} Z`;
            return (
              <g key={fz}>
                {isActive && (
                  <path d={areaPath} fill={colorsSoft[fz]} />
                )}
                <polyline
                  points={points}
                  fill="none"
                  stroke={colors[fz]}
                  strokeWidth={isActive ? 2.4 : 1.2}
                  opacity={isActive ? 1 : 0.55}
                />
                {/* Puntos por nodo (omitimos el sintético h=0) */}
                {rows.map((r) => (
                  <g key={`${fz}-${r.h}`}>
                    {isActive && (
                      // Hit-area transparente más grande para que el hover
                      // sea cómodo sin pintar encima del punto visible.
                      <circle
                        cx={padding.left + xScale(r.qe[fz])}
                        cy={yScale(r.h)}
                        r={7}
                        fill="transparent"
                        onMouseEnter={() => setHoveredH(r.h)}
                        onMouseLeave={() => setHoveredH(null)}
                        style={{ cursor: 'crosshair' }}
                      />
                    )}
                    <circle
                      cx={padding.left + xScale(r.qe[fz])}
                      cy={yScale(r.h)}
                      r={isActive ? 2.5 : 1.4}
                      fill={colors[fz]}
                      opacity={isActive ? 1 : 0.55}
                      pointerEvents="none"
                    />
                  </g>
                ))}
              </g>
            );
          })}

          {/* Tooltip + guía horizontal para el punto hovereado de la zona activa */}
          {hoveredH !== null && (() => {
            const r = rows.find((row) => row.h === hoveredH);
            if (!r) return null;
            const cx = padding.left + xScale(r.qe[facadeZone]);
            const cy = yScale(r.h);
            const tooltipW = 78;
            const tooltipH = 30;
            // Volcar a la izquierda si nos saldríamos por la derecha.
            const tooltipX =
              cx + 6 + tooltipW > width - padding.right
                ? cx - tooltipW - 6
                : cx + 6;
            const tooltipY = Math.max(
              padding.top,
              Math.min(cy - tooltipH / 2, height - padding.bottom - tooltipH),
            );
            return (
              <g pointerEvents="none">
                <line
                  x1={padding.left}
                  y1={cy}
                  x2={cx}
                  y2={cy}
                  stroke="var(--border-card)"
                  strokeWidth={0.5}
                  strokeDasharray="2 2"
                />
                <rect
                  x={tooltipX}
                  y={tooltipY}
                  width={tooltipW}
                  height={tooltipH}
                  rx={3}
                  fill="var(--bg-card)"
                  stroke="var(--border-card)"
                  strokeWidth={0.6}
                />
                <text
                  x={tooltipX + 6}
                  y={tooltipY + 11}
                  fontSize={9}
                  fill="var(--text-muted)"
                  fontFamily="JetBrains Mono, ui-monospace, monospace"
                >
                  h = {r.h.toFixed(1)} m
                </text>
                <text
                  x={tooltipX + 6}
                  y={tooltipY + 23}
                  fontSize={10}
                  fill={colors[facadeZone]}
                  fontFamily="JetBrains Mono, ui-monospace, monospace"
                  fontWeight={700}
                >
                  qe = {r.qe[facadeZone].toFixed(3)} kN/m²
                </text>
              </g>
            );
          })()}

          {/* Ticks X (qe) */}
          {[0, maxQe * 0.5, maxQe].map((q, i) => (
            <g key={i}>
              <text
                x={padding.left + xScale(q)}
                y={height - padding.bottom + 13}
                fontSize={9}
                fill="var(--text-muted)"
                textAnchor="middle"
                fontFamily="JetBrains Mono, ui-monospace, monospace"
              >
                {q.toFixed(2)}
              </text>
            </g>
          ))}
          <text
            x={width - padding.right}
            y={height - 4}
            fontSize={9}
            fill="var(--text-muted)"
            textAnchor="end"
            fontFamily="JetBrains Mono, ui-monospace, monospace"
          >
            qe (kN/m²)
          </text>
        </svg>

        <div
          style={{
            display: 'flex',
            gap: 12,
            marginTop: 8,
            paddingTop: 8,
            borderTop: '1px solid var(--border-card)',
            flexWrap: 'wrap',
          }}
        >
          {FACADE_ZONES.map((fz) => {
            const isActive = fz === facadeZone;
            return (
              <div
                key={fz}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 10,
                  color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontWeight: isActive ? 600 : 500,
                }}
              >
                <span
                  style={{
                    width: 12,
                    height: 3,
                    borderRadius: 1.5,
                    background: colors[fz],
                  }}
                />
                Zona {fz}
                {isActive && (
                  <span
                    style={{
                      color: 'var(--primary)',
                      fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    ({rows[rows.length - 1]?.qe[fz].toFixed(3) ?? '—'})
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Altitude table — H(m) × Zona A/B/C/D con botón copiar
// ─────────────────────────────────────────────────────────────────────────────

interface AltitudeTableProps {
  rows: ReturnType<typeof buildWindAltitudeTable>;
  buildingHeight: number;
  facadeZone: WindFacadeZone;
}

function AltitudeTable({
  rows,
  buildingHeight,
  facadeZone,
}: AltitudeTableProps) {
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
    <div style={cardStyle}>
      <div style={cardTitleRow}>
        <h4 style={cardTitle}>5 · Tabla de valores por altura</h4>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={cardRef}>
            kN/m² — fila resaltada: coronación, columna resaltada: zona activa
          </span>
          <button
            type="button"
            onClick={copyTable}
            style={{
              fontSize: 10,
              fontWeight: 600,
              padding: '4px 10px',
              background: copied ? 'var(--success-glow)' : 'var(--bg-card)',
              border: `1px solid ${
                copied ? 'var(--success)' : 'var(--border-card)'
              }`,
              color: copied ? 'var(--success)' : 'var(--text-secondary)',
              borderRadius: 4,
              cursor: 'pointer',
              letterSpacing: 0.3,
            }}
          >
            {copied ? '✓ Copiada (TSV)' : 'Copiar tabla'}
          </button>
        </div>
      </div>

      <div
        style={{
          border: '1px solid var(--border-card)',
          borderRadius: 6,
          overflow: 'auto',
          background: 'var(--bg-card)',
          maxHeight: 280,
        }}
      >
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            fontSize: 12,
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
                    {r.h.toFixed(1)}
                    {isTop ? ' ▸' : ''}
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
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Primitivos compartidos
// ─────────────────────────────────────────────────────────────────────────────

const cardStyle: React.CSSProperties = {
  background: 'var(--bg-card)',
  border: '1px solid var(--border-card)',
  borderRadius: 10,
  padding: '14px 16px',
};

const cardTitle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  color: 'var(--primary)',
  textTransform: 'uppercase' as const,
  letterSpacing: 0.6,
  margin: 0,
};

const cardTitleRow: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 10,
  gap: 8,
};

const cardRef: React.CSSProperties = {
  fontSize: 10,
  color: 'var(--text-muted)',
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
};

const controlLabel: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  fontSize: 11,
  fontWeight: 500,
  color: 'var(--text-secondary)',
  marginBottom: 5,
};

const controlRef: React.CSSProperties = {
  fontSize: 9,
  color: 'var(--text-muted)',
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
};

const segmented: React.CSSProperties = {
  display: 'flex',
  background: 'var(--surface-2)',
  border: '1px solid var(--border-card)',
  borderRadius: 7,
  padding: 3,
  gap: 2,
};

const segSub: React.CSSProperties = {
  display: 'block',
  fontSize: 8.5,
  color: 'var(--text-muted)',
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
  marginTop: 1,
  fontWeight: 400,
};

const formulaCell: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap' as const,
  gap: 4,
  padding: '8px 10px',
  background: 'var(--primary-glow)',
  border: '1px solid rgba(36, 64, 40, 0.16)',
  borderRadius: 6,
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
  fontSize: 12,
  fontVariantNumeric: 'tabular-nums' as const,
};

const formulaValue: React.CSSProperties = {
  color: 'var(--text-primary)',
  fontWeight: 700,
};

const noteBox: React.CSSProperties = {
  fontSize: 10.5,
  color: 'var(--text-muted)',
  background: 'var(--surface-2)',
  borderLeft: '2px solid var(--secondary)',
  borderRadius: 4,
  padding: '6px 10px',
  lineHeight: 1.4,
};

// ─────────────────────────────────────────────────────────────────────────────
// SegBtn — botón segmentado reutilizable
// ─────────────────────────────────────────────────────────────────────────────

interface SegBtnProps {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

function SegBtn({
  active,
  onClick,
  disabled,
  style,
  children,
}: SegBtnProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      disabled={disabled}
      style={{
        flex: 1,
        padding: '6px 8px',
        fontSize: 11.5,
        fontWeight: 500,
        color: active ? 'var(--primary)' : 'var(--text-secondary)',
        background: active ? 'var(--bg-card)' : 'transparent',
        border: '1px solid',
        borderColor: active ? 'var(--border-card)' : 'transparent',
        borderRadius: 5,
        cursor: disabled ? 'default' : 'pointer',
        fontFamily: 'inherit',
        textAlign: 'center',
        transition: 'all 0.12s ease',
        opacity: disabled ? 0.6 : 1,
        minWidth: 44,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Th / Td auxiliares
// ─────────────────────────────────────────────────────────────────────────────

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
