/**
 * PanelCanvas3D — visor 3D orbital del panel y su entramado.
 *
 * Reproduce la interactividad del visor 3D que existía inline en App.tsx:
 *  - Arrastrar con el ratón = orbitar (rotX vertical / rotY horizontal).
 *  - Shift + arrastrar = pan.
 *  - Rueda = zoom (alrededor del cursor).
 *  - 1 dedo = orbitar (touch).
 *  - Modo "sólido" (caras 3D) o "wireframe" (ejes de las piezas).
 *  - Hover y selección de pieza con resaltado.
 *
 * El visor es de SOLO LECTURA: no se editan los huecos arrastrando. Los
 * huecos se ingresan por formulario en el sidebar.
 *
 * La cámara se gestiona internamente; el padre puede pedir un reset
 * incrementando `resetSignal` (cualquier número distinto al anterior).
 */

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { FramingPiece, PanelState } from '../../types';
import {
  generateFramingLayout,
  openingOutlinePoints,
  pieceAxisLine2D,
  pieceBaseColor,
  project3D,
  shadedColor,
  sortedRenderableFaces,
  type Camera3D,
} from '../../lib';

// ─────────────────────────────────────────────────────────────────────────────
// Constantes
// ─────────────────────────────────────────────────────────────────────────────

const SVG_PADDING = 48;
const ORBIT_SENSITIVITY = 0.4;
const ROT_X_MIN = -45;
const ROT_X_MAX = 45;
const ROT_Y_MIN = -80;
const ROT_Y_MAX = 80;
const ZOOM_MIN = 0.2;
const ZOOM_MAX = 5;
const ZOOM_STEP = 1.1;
const DEFAULT_ROT_X = 15;
const DEFAULT_ROT_Y = -20;

// ─────────────────────────────────────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────────────────────────────────────

export interface PanelCanvas3DProps {
  panel: PanelState;
  /** "solid" pinta caras; "wireframe" pinta solo ejes. */
  modelMode?: 'solid' | 'wireframe';
  /** Pieza seleccionada (controlado opcionalmente desde fuera). */
  selectedPieceId?: string | null;
  onSelectPiece?: (id: string | null) => void;
  /** Cambiar este número resetea la cámara a la posición por defecto. */
  resetSignal?: number;
  /** Fondo del lienzo (por defecto oscuro como el visor original). */
  background?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Componente
// ─────────────────────────────────────────────────────────────────────────────

export function PanelCanvas3D({
  panel,
  modelMode = 'solid',
  selectedPieceId: controlledSelectedId,
  onSelectPiece,
  resetSignal = 0,
  background = 'radial-gradient(circle at 35% 30%, #1a2530 0%, #0b0f19 70%)',
}: PanelCanvas3DProps) {
  // Tamaño del lienzo medido por ResizeObserver.
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setSize({
        w: Math.max(320, Math.round(rect.width)),
        h: Math.max(240, Math.round(rect.height)),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Estado de cámara.
  const [rotX, setRotX] = useState(DEFAULT_ROT_X);
  const [rotY, setRotY] = useState(DEFAULT_ROT_Y);
  const [userZoom, setUserZoom] = useState(1.0);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });

  // Reset al cambiar `resetSignal`.
  useEffect(() => {
    setRotX(DEFAULT_ROT_X);
    setRotY(DEFAULT_ROT_Y);
    setUserZoom(1.0);
    setPanOffset({ x: 0, y: 0 });
  }, [resetSignal]);

  // Estado de interacción.
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, rotX: 0, rotY: 0, panX: 0, panY: 0 });
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(null);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const selectedPieceId =
    controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;

  // Cámara derivada del estado.
  const camera = useMemo<Camera3D>(
    () => ({
      rotX,
      rotY,
      userZoom,
      panOffset,
      svgWidth: size.w,
      svgHeight: size.h,
      padding: SVG_PADDING,
      panelWidth: panel.width,
      panelHeight: panel.height,
    }),
    [rotX, rotY, userZoom, panOffset, size.w, size.h, panel.width, panel.height],
  );

  // Piezas estructurales (puras, memoizadas).
  const pieces: FramingPiece[] = useMemo(
    () => generateFramingLayout(panel),
    [panel],
  );

  // Caras renderizables (algoritmo del pintor).
  const renderableFaces = useMemo(
    () => sortedRenderableFaces(pieces, panel.sections, camera),
    [pieces, panel.sections, camera],
  );

  // Mapa rápido id → pieza (para el modo wireframe y los ejes).
  const piecesById = useMemo(() => {
    const map = new Map<string, FramingPiece>();
    for (const p of pieces) map.set(p.id, p);
    return map;
  }, [pieces]);

  // Contorno del panel proyectado.
  const panelOutline = useMemo(() => {
    const corners = [
      { x: 0, y: 0, z: 0 },
      { x: panel.width, y: 0, z: 0 },
      { x: panel.width, y: panel.height, z: 0 },
      { x: 0, y: panel.height, z: 0 },
    ].map((c) => project3D(camera, c));
    return corners.map((p) => `${p.x},${p.y}`).join(' ');
  }, [camera, panel.width, panel.height]);

  // ─────────────────────────────────────────────────────────────────────────
  // Selección
  // ─────────────────────────────────────────────────────────────────────────

  const togglePieceSelection = useCallback(
    (id: string) => {
      const next = selectedPieceId === id ? null : id;
      if (onSelectPiece) onSelectPiece(next);
      else setInternalSelectedId(next);
    },
    [selectedPieceId, onSelectPiece],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Mouse / touch
  // ─────────────────────────────────────────────────────────────────────────

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (e.button === 2) return;
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        rotX,
        rotY,
        panX: panOffset.x,
        panY: panOffset.y,
      };
    },
    [rotX, rotY, panOffset.x, panOffset.y],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!isDragging) return;
      const start = dragStartRef.current;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (e.shiftKey) {
        setPanOffset({ x: start.panX + dx, y: start.panY + dy });
      } else {
        const newRotY = clamp(start.rotY + dx * ORBIT_SENSITIVITY, ROT_Y_MIN, ROT_Y_MAX);
        const newRotX = clamp(start.rotX - dy * ORBIT_SENSITIVITY, ROT_X_MIN, ROT_X_MAX);
        setRotY(newRotY);
        setRotX(newRotX);
      }
    },
    [isDragging],
  );

  const handleMouseUp = useCallback(() => setIsDragging(false), []);

  const handleWheel = useCallback((e: React.WheelEvent<SVGSVGElement>) => {
    // No usamos preventDefault para no romper el listener pasivo.
    if (e.deltaY < 0) {
      setUserZoom((prev) => Math.min(ZOOM_MAX, prev * ZOOM_STEP));
    } else {
      setUserZoom((prev) => Math.max(ZOOM_MIN, prev / ZOOM_STEP));
    }
  }, []);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<SVGSVGElement>) => {
      if (e.touches.length !== 1) return;
      setIsDragging(true);
      dragStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        rotX,
        rotY,
        panX: panOffset.x,
        panY: panOffset.y,
      };
    },
    [rotX, rotY, panOffset.x, panOffset.y],
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<SVGSVGElement>) => {
      if (!isDragging || e.touches.length !== 1) return;
      const start = dragStartRef.current;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      const newRotY = clamp(start.rotY + dx * ORBIT_SENSITIVITY, ROT_Y_MIN, ROT_Y_MAX);
      const newRotX = clamp(start.rotX - dy * ORBIT_SENSITIVITY, ROT_X_MIN, ROT_X_MAX);
      setRotY(newRotY);
      setRotX(newRotX);
    },
    [isDragging],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div
      ref={wrapperRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 320,
        background,
        borderRadius: 12,
        border: '1px solid rgba(36, 64, 40, 0.18)',
        boxShadow: 'inset 0 0 28px rgba(0, 0, 0, 0.55)',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <svg
        width={size.w}
        height={size.h}
        viewBox={`0 0 ${size.w} ${size.h}`}
        style={{
          display: 'block',
          cursor: isDragging ? 'grabbing' : 'grab',
          touchAction: 'none',
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleMouseUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Contorno del panel en el plano Z=0 como guía visual */}
        <polygon
          points={panelOutline}
          fill="rgba(255, 255, 255, 0.005)"
          stroke="rgba(255, 255, 255, 0.10)"
          strokeWidth={1.4}
          strokeDasharray="4 4"
        />

        {/* Huecos translúcidos en Z=0, antes de las piezas */}
        {panel.openings.map((op) => (
          <polygon
            key={`opening-plane-${op.id}`}
            points={openingOutlinePoints(camera, op)}
            fill="rgba(21, 194, 236, 0.06)"
            stroke="rgba(21, 194, 236, 0.45)"
            strokeWidth={1.5}
            style={{ filter: 'drop-shadow(0 0 4px rgba(21, 194, 236, 0.18))' }}
          />
        ))}

        {/* Piezas — caras sólidas o ejes según modo */}
        {modelMode === 'solid'
          ? renderableFaces.map(({ piece, face }, idx) => {
              const isSelected = selectedPieceId === piece.id;
              const isHovered = hoveredPieceId === piece.id;
              const base = pieceBaseColor(piece.type, isSelected);
              const fill = shadedColor(base, face.shading);
              const stroke = shadedColor(base, face.shading * 0.78);
              const points = face.vertices.map((p) => `${p.x},${p.y}`).join(' ');
              return (
                <polygon
                  key={`face-${piece.id}-${face.type}-${idx}`}
                  points={points}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={0.6}
                  onMouseEnter={() => setHoveredPieceId(piece.id)}
                  onMouseLeave={() => setHoveredPieceId((cur) => (cur === piece.id ? null : cur))}
                  onClick={() => togglePieceSelection(piece.id)}
                  style={{
                    cursor: 'pointer',
                    transition: 'opacity 0.12s ease, stroke-width 0.12s ease',
                    opacity: isHovered ? 1 : 0.92,
                    strokeWidth: isHovered || isSelected ? 1.2 : 0.6,
                    filter: isSelected
                      ? 'drop-shadow(0 0 3px rgba(223, 156, 44, 0.85))'
                      : undefined,
                  }}
                />
              );
            })
          : Array.from(piecesById.values()).map((piece) => {
              const isSelected = selectedPieceId === piece.id;
              const isHovered = hoveredPieceId === piece.id;
              const base = pieceBaseColor(piece.type, isSelected);
              const { start, end } = pieceAxisLine2D(camera, panel, piece);
              const isShort = piece.type.startsWith('montante-corto');
              return (
                <g
                  key={`axis-${piece.id}`}
                  onMouseEnter={() => setHoveredPieceId(piece.id)}
                  onMouseLeave={() => setHoveredPieceId((cur) => (cur === piece.id ? null : cur))}
                  onClick={() => togglePieceSelection(piece.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {/* Hitbox transparente para facilitar hover/click */}
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="transparent"
                    strokeWidth={14}
                  />
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke={base}
                    strokeWidth={isHovered || isSelected ? 4.5 : 2.5}
                    strokeDasharray={isShort ? '4 3' : undefined}
                    style={{
                      transition: 'stroke-width 0.12s ease',
                      filter: isSelected
                        ? 'drop-shadow(0 0 4px rgba(223, 156, 44, 0.85))'
                        : undefined,
                    }}
                  />
                  <circle cx={start.x} cy={start.y} r={isHovered ? 4.5 : 3} fill={base} />
                  <circle cx={end.x} cy={end.y} r={isHovered ? 4.5 : 3} fill={base} />
                </g>
              );
            })}
      </svg>

      {/* HUD: ángulos y zoom actuales (esquina inferior-izq, no interactivo) */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: 12,
          bottom: 10,
          padding: '4px 10px',
          fontSize: 11,
          fontFamily: 'ui-monospace, "JetBrains Mono", "SF Mono", Menlo, monospace',
          color: 'rgba(255, 255, 255, 0.78)',
          background: 'rgba(11, 15, 25, 0.55)',
          border: '1px solid rgba(255, 255, 255, 0.10)',
          borderRadius: 6,
          letterSpacing: 0.3,
          pointerEvents: 'none',
        }}
      >
        rotX {rotX.toFixed(0)}° · rotY {rotY.toFixed(0)}° · zoom {userZoom.toFixed(2)}×
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export default PanelCanvas3D;
