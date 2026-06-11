/**
 * ResizableDivider — divisor vertical redimensionable entre dos paneles.
 *
 * Uso: colocar entre el sidebar y el canvas (o entre dos paneles cualesquiera
 * en un layout horizontal). El padre controla el ancho vía `width` y escucha
 * `onWidthChange` durante el arrastre.
 *
 * Comportamiento:
 *  - Arrastrar con el ratón (o el dedo) redimensiona el panel a la izquierda
 *  - Snap a la rejilla indicada (por defecto 20 px)
 *  - Doble clic → restablece al `defaultWidth`
 *  - El ancho se persiste en `localStorage` con la clave `storageKey`
 *  - Estados visuales: reposo, hover (resalta el handle), arrastrando
 *    (cambia color y muestra tooltip con el ancho actual en px)
 *  - Bloqueado en los extremos `min`/`max` (el cursor se mantiene
 *    `col-resize` para que el usuario sepa que el divisor sigue activo)
 *
 * Accesibilidad: el divisor es un elemento puramente decorativo (no tiene
 * valor semántico), pero conserva `aria-hidden` y `role="separator"` con
 * `aria-orientation="vertical"` y `aria-valuenow` para lectores.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export interface ResizableDividerProps {
  width: number;
  onWidthChange: (next: number) => void;
  /** Ancho mínimo permitido (px). */
  min?: number;
  /** Ancho máximo permitido (px). */
  max?: number;
  /** Incremento de snap (px). 0 desactiva el snap. */
  snap?: number;
  /** Ancho por defecto al que vuelve con doble clic / reset. */
  defaultWidth?: number;
  /** Clave de localStorage para persistir el ancho entre sesiones. */
  storageKey?: string;
  /** Grosor visible del divisor (px). Por defecto 6. */
  thickness?: number;
  /** ID opcional para aria-controls. */
  controlsId?: string;
}

const MIN_DEFAULT = 280;
const MAX_DEFAULT = 600;
const SNAP_DEFAULT = 20;
const DEFAULT_WIDTH_DEFAULT = 340;
const STORAGE_KEY_DEFAULT = 'lignumtech.editor.sidebar.width';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function snap(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

function loadPersisted(
  storageKey: string,
  defaultWidth: number,
  min: number,
  max: number,
  snapStep: number,
): number {
  if (typeof window === 'undefined') return defaultWidth;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return defaultWidth;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return defaultWidth;
    return clamp(snap(parsed, snapStep), min, max);
  } catch {
    return defaultWidth;
  }
}

function persist(storageKey: string, value: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, String(value));
  } catch {
    // almacenamiento lleno o desactivado — ignorar
  }
}

export function ResizableDivider({
  width,
  onWidthChange,
  min = MIN_DEFAULT,
  max = MAX_DEFAULT,
  snap: snapStep = SNAP_DEFAULT,
  defaultWidth = DEFAULT_WIDTH_DEFAULT,
  storageKey = STORAGE_KEY_DEFAULT,
  thickness = 6,
  controlsId,
}: ResizableDividerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isHover, setIsHover] = useState(false);
  // Guardamos el X inicial y el ancho inicial al empezar a arrastrar
  // para calcular el delta sin depender del width en cada frame.
  const dragState = useRef<{ startX: number; startWidth: number } | null>(null);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Sólo botón izquierdo o táctil
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      dragState.current = { startX: e.clientX, startWidth: width };
      setIsDragging(true);
    },
    [width],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging || !dragState.current) return;
      const dx = e.clientX - dragState.current.startX;
      const next = clamp(
        snap(dragState.current.startWidth + dx, snapStep),
        min,
        max,
      );
      if (next !== width) onWidthChange(next);
    },
    [isDragging, onWidthChange, width, min, max, snapStep],
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDragging) return;
      try {
        (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
      } catch {
        // puede que ya no esté capturado
      }
      dragState.current = null;
      setIsDragging(false);
      // Persistir al soltar (no en cada move para no machacar localStorage)
      persist(storageKey, width);
    },
    [isDragging, width, storageKey],
  );

  const onDoubleClick = useCallback(() => {
    onWidthChange(defaultWidth);
    persist(storageKey, defaultWidth);
  }, [defaultWidth, onWidthChange, storageKey]);

  // Persistir también si el padre cambia el ancho desde fuera
  useEffect(() => {
    if (!isDragging) persist(storageKey, width);
  }, [width, isDragging, storageKey]);

  // Si la clave de storage cambia, recargar el valor persistido
  useEffect(() => {
    const persisted = loadPersisted(storageKey, defaultWidth, min, max, snapStep);
    if (persisted !== width) onWidthChange(persisted);
    // sólo cuando cambia la clave
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  // Limpieza al desmontar
  useEffect(() => {
    return () => {
      dragState.current = null;
    };
  }, []);

  const isAtMin = width <= min;
  const isAtMax = width >= max;

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-controls={controlsId}
      aria-label={`Redimensionar panel lateral (${width} px)`}
      title="Arrastra para redimensionar · Doble clic para restablecer"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onDoubleClick={onDoubleClick}
      onMouseEnter={() => setIsHover(true)}
      onMouseLeave={() => setIsHover(false)}
      style={{
        width: thickness,
        flexShrink: 0,
        position: 'relative',
        cursor: 'col-resize',
        background: isDragging
          ? 'var(--primary-glow)'
          : isHover
            ? 'rgba(36, 64, 40, 0.06)'
            : 'transparent',
        // Hairline a cada lado para que la pista sea visible sin gritar
        backgroundImage: `linear-gradient(to right, var(--border-card) 0, var(--border-card) 1px, transparent 1px, transparent ${thickness - 1}px, var(--border-card) ${thickness - 1}px, var(--border-card) ${thickness}px)`,
        transition: isDragging ? 'none' : 'background 0.15s ease',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      {/* Handle central con tres puntos */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 18,
          height: 36,
          background: isDragging ? 'var(--primary)' : 'var(--bg-card)',
          border: `1px solid ${
            isDragging ? 'var(--primary)' : 'var(--border-card)'
          }`,
          borderRadius: 4,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          boxShadow: isDragging
            ? '0 2px 8px rgba(36, 64, 40, 0.25)'
            : '0 1px 2px rgba(0,0,0,0.04)',
          transition: isDragging
            ? 'none'
            : 'background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        <HandleDot color={isDragging ? '#fff' : 'var(--text-muted)'} />
        <HandleDot color={isDragging ? '#fff' : 'var(--text-muted)'} />
        <HandleDot color={isDragging ? '#fff' : 'var(--text-muted)'} />
      </div>

      {/* Tooltip con el ancho actual durante el arrastre */}
      {isDragging && (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: 12,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--primary)',
            color: '#fff',
            fontSize: 11,
            fontWeight: 600,
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
            padding: '3px 8px',
            borderRadius: 4,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 6px rgba(36, 64, 40, 0.25)',
            zIndex: 10,
          }}
        >
          {width} px
        </div>
      )}

      {/* Indicador de extremo alcanzado */}
      {(isAtMin || isAtMax) && isHover && !isDragging && (
        <div
          aria-hidden
          style={{
            position: 'absolute',
            top: 8,
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: 9,
            fontWeight: 600,
            color: 'var(--text-muted)',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-card)',
            padding: '1px 5px',
            borderRadius: 3,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          }}
        >
          {isAtMin ? 'mín' : 'máx'}
        </div>
      )}
    </div>
  );
}

function HandleDot({ color }: { color: string }) {
  return (
    <span
      style={{
        width: 2,
        height: 2,
        background: color,
        borderRadius: '50%',
        display: 'block',
      }}
    />
  );
}

export default ResizableDivider;
