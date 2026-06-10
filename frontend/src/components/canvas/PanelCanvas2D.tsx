/**
 * PanelCanvas2D — vista cenital plana del entramado del panel.
 *
 * Es complementaria al visor 3D: dibuja todas las piezas del framing en
 * proyección frontal (vista alzado) sin perspectiva. Útil para revisar
 * rápidamente la modulación de montantes y la posición exacta de huecos.
 *
 * Se actualiza en tiempo real al editar el draft del panel y permite
 * hover/seleccionar piezas (mismo modelo que el 3D).
 */

import { useMemo, useState } from 'react';

import type { FramingPiece, PanelState } from '../../types';
import { generateFramingLayout, pieceBaseColor, shadedColor } from '../../lib';

export interface PanelCanvas2DProps {
  panel: PanelState;
  selectedPieceId?: string | null;
  onSelectPiece?: (id: string | null) => void;
  /** Si es false, oculta las cotas exteriores. */
  showDimensions?: boolean;
}

export function PanelCanvas2D({
  panel,
  selectedPieceId: controlledSelectedId,
  onSelectPiece,
  showDimensions = true,
}: PanelCanvas2DProps) {
  const { width, height, openings } = panel;

  // Margen en metros para encajar las cotas alrededor del panel.
  const margin = 0.4;
  const totalW = width + margin * 2;
  const totalH = height + margin * 2;

  const pieces: FramingPiece[] = useMemo(
    () => generateFramingLayout(panel),
    [panel],
  );

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const selectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;

  function togglePiece(id: string) {
    const next = selectedId === id ? null : id;
    if (onSelectPiece) onSelectPiece(next);
    else setInternalSelectedId(next);
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        minHeight: 320,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#ffffff',
        borderRadius: 12,
        border: '1px solid var(--border-card)',
        boxShadow: 'var(--shadow-sm)',
        padding: 16,
        overflow: 'hidden',
      }}
    >
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', height: '100%', maxHeight: '100%' }}
        role="img"
        aria-label="Vista 2D del panel y su entramado"
      >
        <defs>
          <pattern id="grid-2d" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
            <path
              d="M 0.5 0 L 0 0 0 0.5"
              fill="none"
              stroke="rgba(36, 64, 40, 0.06)"
              strokeWidth="0.005"
            />
          </pattern>
        </defs>
        <rect width={totalW} height={totalH} fill="url(#grid-2d)" />

        {/* Origen en la esquina inferior-izquierda del panel real */}
        <g transform={`translate(${margin}, ${margin})`}>
          {/* Cuerpo del panel (fondo claro) */}
          <rect
            x={0}
            y={0}
            width={width}
            height={height}
            fill="#fefaf2"
            stroke="rgba(36, 64, 40, 0.20)"
            strokeWidth="0.02"
            vectorEffect="non-scaling-stroke"
          />

          {/* Piezas estructurales (rectángulos rellenos) */}
          {pieces.map((piece) => {
            const isSelected = selectedId === piece.id;
            const isHovered = hoveredId === piece.id;
            const base = pieceBaseColor(piece.type, isSelected);
            // El framing se dibuja con coordenadas Y desde arriba en el modelo
            // (el durmiente está en y=0). En la pantalla queremos arriba=arriba
            // por lo que invertimos: yScreen = height - y - h.
            const yScreen = height - piece.y - piece.h;
            return (
              <rect
                key={piece.id}
                x={piece.x}
                y={yScreen}
                width={piece.w}
                height={piece.h}
                fill={shadedColor(base, 0.92)}
                stroke={shadedColor(base, 0.6)}
                strokeWidth="0.012"
                vectorEffect="non-scaling-stroke"
                onMouseEnter={() => setHoveredId(piece.id)}
                onMouseLeave={() => setHoveredId((cur) => (cur === piece.id ? null : cur))}
                onClick={() => togglePiece(piece.id)}
                style={{
                  cursor: 'pointer',
                  transition: 'fill 0.12s ease, stroke-width 0.12s ease',
                  filter: isSelected
                    ? 'drop-shadow(0 0 4px rgba(223, 156, 44, 0.65))'
                    : isHovered
                      ? 'drop-shadow(0 0 2px rgba(36, 64, 40, 0.3))'
                      : undefined,
                }}
              />
            );
          })}

          {/* Huecos por encima de las piezas (translúcidos) */}
          {openings.map((op) => {
            const yScreen = height - op.y - op.h;
            return (
              <g key={op.id} style={{ pointerEvents: 'none' }}>
                <rect
                  x={op.x}
                  y={yScreen}
                  width={op.w}
                  height={op.h}
                  fill={op.type === 'puerta' ? 'rgba(223, 156, 44, 0.22)' : 'rgba(21, 194, 236, 0.18)'}
                  stroke={op.type === 'puerta' ? '#a16207' : '#15c2ec'}
                  strokeWidth="0.025"
                  strokeDasharray="0.06 0.04"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={op.x + op.w / 2}
                  y={yScreen + op.h / 2}
                  fontSize="0.16"
                  fontWeight="700"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={op.type === 'puerta' ? '#5b4106' : '#0f7ea8'}
                  style={{ fontFamily: 'inherit' }}
                >
                  {op.type === 'puerta' ? 'P' : 'V'}
                </text>
              </g>
            );
          })}

          {/* Cotas exteriores */}
          {showDimensions && (
            <g style={{ pointerEvents: 'none' }}>
              {/* Cota horizontal (debajo del panel) */}
              <line
                x1={0}
                y1={height + 0.15}
                x2={width}
                y2={height + 0.15}
                stroke="var(--text-muted)"
                strokeWidth="0.01"
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={width / 2}
                y={height + 0.32}
                fontSize="0.13"
                textAnchor="middle"
                fill="var(--text-secondary)"
                style={{ fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums' }}
              >
                {width.toFixed(2)} m
              </text>

              {/* Cota vertical (izquierda) */}
              <line
                x1={-0.15}
                y1={0}
                x2={-0.15}
                y2={height}
                stroke="var(--text-muted)"
                strokeWidth="0.01"
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={-0.22}
                y={height / 2}
                fontSize="0.13"
                textAnchor="middle"
                fill="var(--text-secondary)"
                transform={`rotate(-90, -0.22, ${height / 2})`}
                style={{ fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums' }}
              >
                {height.toFixed(2)} m
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}

export default PanelCanvas2D;
