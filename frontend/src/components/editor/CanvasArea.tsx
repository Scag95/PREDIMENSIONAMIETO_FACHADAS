/**
 * CanvasArea — área central del editor (preview del panel + acciones).
 *
 * En el paso 4 es un STUB visual: un panel SVG sencillo que dibuja el
 * rectángulo del panel a escala, las ventanas y puertas, y los bordes
 * (durmiente, testero, jambas). No es el canvas 3D ni el editor interactivo;
 * el motor de framing completo y el 3D llegarán en un paso posterior.
 *
 * El objetivo aquí es: el usuario abre la app, ve su panel actualizado en
 * tiempo real al cambiar dimensiones / huecos en el sidebar, y siente que
 * la nueva UI ya hace algo útil.
 */

import { useMemo } from 'react';

import type { PanelState } from '../../types';

export interface CanvasAreaProps {
  panel: PanelState;
  /** Si es true, mostramos los bordes (durmiente / testero / jambas) en color madera. */
  showFraming?: boolean;
}

export function CanvasArea({ panel, showFraming = true }: CanvasAreaProps) {
  const { width, height, openings, sections } = panel;

  // Layout responsivo: el SVG ocupa todo el área pero mantenemos un viewBox
  // proporcional al panel real. Añadimos un margen para anotaciones.
  const margin = 0.25; // metros alrededor del panel
  const totalW = width + margin * 2;
  const totalH = height + margin * 2;

  // mm → m para los bordes
  const bDurmiente = sections.durmiente.b / 1000;
  const bTestero = sections.testero.b / 1000;
  const bJamba = sections.jamba.b / 1000;

  const dimensions = useMemo(
    () => ({
      areaTotal: width * height,
      areaHuecos: openings.reduce((sum, op) => sum + op.w * op.h, 0),
    }),
    [width, height, openings],
  );

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        background: '#fafaf6',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.75rem 1.25rem',
          borderBottom: '1px solid var(--border-card)',
          background: 'var(--bg-card)',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
          <Stat label="Panel" value={`${width.toFixed(2)} × ${height.toFixed(2)} m`} />
          <Stat
            label="Área"
            value={`${dimensions.areaTotal.toFixed(2)} m²`}
          />
          <Stat
            label="Huecos"
            value={
              openings.length
                ? `${openings.length} · ${dimensions.areaHuecos.toFixed(2)} m²`
                : 'Sin huecos'
            }
          />
        </div>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          Vista previa · se actualiza en tiempo real
        </div>
      </div>

      <div
        style={{
          flex: 1,
          padding: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 0,
        }}
      >
        <svg
          viewBox={`0 0 ${totalW} ${totalH}`}
          preserveAspectRatio="xMidYMid meet"
          style={{
            width: '100%',
            height: '100%',
            maxHeight: '100%',
            background: '#ffffff',
            border: '1px solid var(--border-card)',
            borderRadius: 12,
            boxShadow: 'var(--shadow-sm)',
          }}
          role="img"
          aria-label="Vista esquemática del panel"
        >
          {/* Cuadrícula sutil */}
          <defs>
            <pattern
              id="grid"
              width="0.5"
              height="0.5"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 0.5 0 L 0 0 0 0.5"
                fill="none"
                stroke="rgba(36, 64, 40, 0.06)"
                strokeWidth="0.005"
              />
            </pattern>
          </defs>
          <rect width={totalW} height={totalH} fill="url(#grid)" />

          {/* Panel */}
          <g transform={`translate(${margin}, ${margin})`}>
            {/* Fondo del panel */}
            <rect
              x={0}
              y={0}
              width={width}
              height={height}
              fill="#fefaf2"
              stroke="rgba(36, 64, 40, 0.28)"
              strokeWidth="0.02"
              vectorEffect="non-scaling-stroke"
            />

            {/* Bordes de framing */}
            {showFraming && (
              <g fill="rgba(223, 156, 44, 0.32)" stroke="#a16207" strokeWidth="0.015" vectorEffect="non-scaling-stroke">
                {/* Durmiente */}
                <rect x={0} y={0} width={width} height={bDurmiente} />
                {/* Testero */}
                <rect x={0} y={height - bTestero} width={width} height={bTestero} />
                {/* Jamba izq */}
                <rect x={0} y={0} width={bJamba} height={height} />
                {/* Jamba der */}
                <rect x={width - bJamba} y={0} width={bJamba} height={height} />
              </g>
            )}

            {/* Huecos */}
            {openings.map((op) => (
              <g key={op.id}>
                <rect
                  x={op.x}
                  y={height - op.y - op.h}
                  width={op.w}
                  height={op.h}
                  fill={op.type === 'puerta' ? 'rgba(223, 156, 44, 0.18)' : 'rgba(36, 64, 40, 0.14)'}
                  stroke={op.type === 'puerta' ? '#a16207' : 'var(--primary)'}
                  strokeWidth="0.025"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={op.x + op.w / 2}
                  y={height - op.y - op.h / 2}
                  fontSize="0.15"
                  fontWeight="600"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={op.type === 'puerta' ? '#5b4106' : 'var(--primary)'}
                  style={{ fontFamily: 'inherit' }}
                >
                  {op.type === 'puerta' ? 'P' : 'V'}
                </text>
              </g>
            ))}

            {/* Cotas */}
            <text
              x={width / 2}
              y={-0.05}
              fontSize="0.12"
              textAnchor="middle"
              fill="var(--text-muted)"
              style={{ fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums' }}
            >
              {width.toFixed(2)} m
            </text>
            <text
              x={-0.05}
              y={height / 2}
              fontSize="0.12"
              textAnchor="middle"
              fill="var(--text-muted)"
              transform={`rotate(-90, -0.05, ${height / 2})`}
              style={{ fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums' }}
            >
              {height.toFixed(2)} m
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

interface StatProps {
  label: string;
  value: string;
}

function Stat({ label, value }: StatProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <span
        style={{
          fontSize: '0.62rem',
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: 'var(--text-muted)',
          fontWeight: 600,
        }}
      >
        {label}
      </span>
      <span
        style={{
          fontSize: '0.82rem',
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
