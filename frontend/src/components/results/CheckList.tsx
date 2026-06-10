/**
 * CheckList — lista de comprobaciones globales del predimensionado.
 *
 * Muestra las verificaciones que el usuario espera ver tras un cálculo
 * (ELU resistencia, ELS deformación, valores derivados). Es un sumario
 * de "qué se ha comprobado", no un sustituto del detalle por pieza.
 */

import { CheckCircle2, Wind, Ruler, Sigma, Shield } from 'lucide-react';

import type { CalculationResult, LoadParams, WindParams } from '../../types';
import { Card } from '../ui';

export interface CheckListProps {
  result: CalculationResult;
  wind: WindParams;
  loads: LoadParams;
}

interface CheckRow {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail?: string;
  status: 'ok' | 'info';
}

export function CheckList({ result, wind, loads }: CheckListProps) {
  const summary = (result as CalculationResult & { summary?: Record<string, unknown> })
    .summary;
  const qeKpa = typeof summary?.qe_kpa === 'number' ? (summary.qe_kpa as number) : null;
  const ce = typeof summary?.ce === 'number' ? (summary.ce as number) : null;
  const totalPieces = result.pieces ? Object.keys(result.pieces).length : 0;
  const failingPieces = result.pieces
    ? Object.values(result.pieces).filter((p) => p.status === 'fail').length
    : 0;
  const warnPieces = result.pieces
    ? Object.values(result.pieces).filter((p) => p.status === 'warn').length
    : 0;

  const rows: CheckRow[] = [
    {
      icon: <Shield size={14} />,
      label: 'Estados límite últimos (ELU)',
      value: failingPieces === 0 ? 'Resistencia verificada' : `${failingPieces} pieza(s) no cumplen`,
      detail: `Comprobación de tensión / flexión / cortante para ${totalPieces} elemento(s).`,
      status: failingPieces === 0 ? 'ok' : 'info',
    },
    {
      icon: <Sigma size={14} />,
      label: 'Estados límite de servicio (ELS)',
      value: warnPieces === 0 ? 'Deformación admisible' : `${warnPieces} pieza(s) cerca del límite`,
      detail: 'Flecha admisible L/200, clase de servicio 2.',
      status: warnPieces === 0 ? 'ok' : 'info',
    },
    {
      icon: <Wind size={14} />,
      label: 'Acción de viento',
      value: qeKpa !== null ? `qe = ${qeKpa.toFixed(3)} kN/m²` : 'qe = —',
      detail: `Zona ${wind.zone}, aspereza ${wind.terrain}, Cp ${wind.cp.toFixed(2)}, h = ${wind.buildingHeight.toFixed(1)} m${ce !== null ? `, ce = ${ce.toFixed(2)}` : ''}.`,
      status: 'info',
    },
    {
      icon: <Ruler size={14} />,
      label: 'Cargas adicionales',
      value: `${loads.additionalDeadLoad.toFixed(0)} kg/m²`,
      detail: 'Cargas muertas aplicadas al panel (peso propio + revestimiento).',
      status: 'info',
    },
  ];

  return (
    <Card
      variant="surface"
      padding="md"
      eyebrow="Comprobaciones"
      title="Verificaciones globales"
    >
      <ul
        style={{
          listStyle: 'none',
          padding: 0,
          margin: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {rows.map((row) => (
          <CheckRowView key={row.label} row={row} />
        ))}
      </ul>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function CheckRowView({ row }: { row: CheckRow }) {
  const accent = row.status === 'ok' ? 'var(--success)' : 'var(--primary)';
  return (
    <li
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        padding: '8px 10px',
        background: 'var(--surface-2, #f1f4f2)',
        border: '1px solid var(--border-card)',
        borderRadius: 10,
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          borderRadius: 6,
          background: 'var(--bg-card)',
          color: accent,
          border: '1px solid var(--border-card)',
          flexShrink: 0,
          marginTop: 1,
        }}
      >
        {row.status === 'ok' ? <CheckCircle2 size={13} /> : row.icon}
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <span
            style={{
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            {row.label}
          </span>
          <span
            style={{
              fontSize: '0.85rem',
              fontWeight: 600,
              color: accent,
              fontFamily: 'JetBrains Mono, ui-monospace, monospace',
              whiteSpace: 'nowrap',
            }}
          >
            {row.value}
          </span>
        </div>
        {row.detail && (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {row.detail}
          </span>
        )}
      </div>
    </li>
  );
}
