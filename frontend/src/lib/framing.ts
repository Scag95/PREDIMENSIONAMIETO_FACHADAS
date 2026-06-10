/**
 * Motor de framing 2D — genera la lista completa de piezas estructurales
 * (durmiente, testero, montantes de borde, jambas, dinteles, alfeizares,
 * montantes largos modulares y montantes cortos) a partir del `PanelState`.
 *
 * Reemplaza la función `generateFramingLayout(panel)` que estaba inline en
 * App.tsx (legacy). La nueva firma devuelve directamente el array en lugar
 * de hacer `setFramingPieces(...)`, para que sea pura y testeable.
 *
 * Unidades:
 *  - Panel y huecos en METROS.
 *  - Secciones en MILÍMETROS, se convierten internamente a metros para
 *    posicionar las piezas en el dibujo.
 */

import type { FramingPiece, Opening, PanelState, Sections } from '../types';

/** Pequeño margen (m) para aceptar una pieza cuyo borde toca casi el obstáculo. */
const OBSTACLE_TOUCH_TOLERANCE_M = 0.01;

interface SectionWidths {
  durmiente: number;
  testero: number;
  jamba: number;
  dintel: number;
  alfeizar: number;
  largo: number;
  corto: number;
  borde: number;
}

/** Convierte las secciones (mm) a anchos del dibujo (m). */
function widthsFromSections(s: Sections): SectionWidths {
  const largo = s.largo.b / 1000.0;
  return {
    durmiente: s.durmiente.b / 1000.0,
    testero: s.testero.b / 1000.0,
    jamba: s.jamba.b / 1000.0,
    dintel: s.dintel.b / 1000.0,
    alfeizar: s.alfeizar.b / 1000.0,
    largo,
    corto: s.corto.b / 1000.0,
    borde: largo,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Generadores por tipo de pieza
// ─────────────────────────────────────────────────────────────────────────────

function makeDurmiente(panel: PanelState, w: SectionWidths): FramingPiece {
  return {
    id: 'durmiente',
    type: 'durmiente',
    name: 'Durmiente',
    x: 0,
    y: 0,
    w: panel.width,
    h: w.durmiente,
    length: panel.width,
    sec_b: panel.sections.durmiente.b,
    sec_h: panel.sections.durmiente.h,
  };
}

function makeTestero(panel: PanelState, w: SectionWidths): FramingPiece {
  return {
    id: 'testero',
    type: 'testero',
    name: 'Testero',
    x: 0,
    y: panel.height - w.testero,
    w: panel.width,
    h: w.testero,
    length: panel.width,
    sec_b: panel.sections.testero.b,
    sec_h: panel.sections.testero.h,
  };
}

function makeEdgeStuds(panel: PanelState, w: SectionWidths): [FramingPiece, FramingPiece] {
  const yStart = w.durmiente;
  const length = panel.height - w.durmiente - w.testero;
  const sec = panel.sections.largo;
  return [
    {
      id: 'borde-izq',
      type: 'borde',
      name: 'Montante de Borde (Izq)',
      x: 0,
      y: yStart,
      w: w.borde,
      h: length,
      length,
      sec_b: sec.b,
      sec_h: sec.h,
    },
    {
      id: 'borde-der',
      type: 'borde',
      name: 'Montante de Borde (Der)',
      x: panel.width - w.borde,
      y: yStart,
      w: w.borde,
      h: length,
      length,
      sec_b: sec.b,
      sec_h: sec.h,
    },
  ];
}

function makeOpeningFraming(
  op: Opening,
  idx: number,
  panel: PanelState,
  w: SectionWidths,
): FramingPiece[] {
  const yStart = w.durmiente;
  const length = panel.height - w.durmiente - w.testero;
  const out: FramingPiece[] = [];

  // Jambas (montantes de hueco)
  out.push({
    id: `jamba-izq-${op.id}`,
    type: 'jamba',
    name: `Montante de Hueco Izq. (Hueco ${idx + 1})`,
    x: op.x - w.jamba,
    y: yStart,
    w: w.jamba,
    h: length,
    length,
    sec_b: panel.sections.jamba.b,
    sec_h: panel.sections.jamba.h,
  });
  out.push({
    id: `jamba-der-${op.id}`,
    type: 'jamba',
    name: `Montante de Hueco Der. (Hueco ${idx + 1})`,
    x: op.x + op.w,
    y: yStart,
    w: w.jamba,
    h: length,
    length,
    sec_b: panel.sections.jamba.b,
    sec_h: panel.sections.jamba.h,
  });

  // Dintel
  out.push({
    id: `dintel-${op.id}`,
    type: 'dintel',
    name: `Dintel (Hueco ${idx + 1})`,
    x: op.x,
    y: op.y + op.h,
    w: op.w,
    h: w.dintel,
    length: op.w,
    sec_b: panel.sections.dintel.b,
    sec_h: panel.sections.dintel.h,
  });

  // Alfeizar (solo ventanas con antepecho)
  if (op.type === 'ventana' && op.y > 0) {
    out.push({
      id: `alfeizar-${op.id}`,
      type: 'alfeizar',
      name: `Alfeizar (Hueco ${idx + 1})`,
      x: op.x,
      y: op.y - w.alfeizar,
      w: op.w,
      h: w.alfeizar,
      length: op.w,
      sec_b: panel.sections.alfeizar.b,
      sec_h: panel.sections.alfeizar.h,
    });
  }

  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Distribución de montantes largos y cortos
// ─────────────────────────────────────────────────────────────────────────────

/** Coordenada X del obstáculo y de su "cara interior" (hacia el siguiente gap). */
interface ObstacleX {
  /** X de la cara exterior de la pieza (borde izq del panel o jamba-izq). */
  startX: number;
  /** X de la cara interior de la pieza (hacia el siguiente gap). */
  endX: number;
}

/**
 * Construye la lista de obstáculos en X que delimitan los huecos disponibles
 * para colocar montantes largos. Cada hueco (jamba-izq + hueco + jamba-der)
 * se trata como un único obstáculo, de modo que los gaps resultantes son
 * exclusivamente las "franjas de pared sólida" entre huecos y entre un hueco
 * y un borde.
 *
 *   - borde-izq:   startX = 0,            endX = w.borde
 *   - hueco-i:     startX = op[i].x - w.jamba,
 *                  endX   = op[i].x + op[i].w + w.jamba
 *   - borde-der:   startX = panel.width - w.borde, endX = panel.width
 */
function collectLongStudObstacles(panel: PanelState, w: SectionWidths): ObstacleX[] {
  const obstacles: ObstacleX[] = [];
  obstacles.push({ startX: 0, endX: w.borde });

  for (const op of panel.openings) {
    obstacles.push({
      startX: op.x - w.jamba,
      endX: op.x + op.w + w.jamba,
    });
  }

  obstacles.push({ startX: panel.width - w.borde, endX: panel.width });
  return obstacles;
}

/**
 * Distribuye montantes en un gap `[start, end]`:
 *   - `gap < target`                            → ninguno (omisión)
 *   - `rebalanceCenter && target ≤ gap < 2·target` → un montante centrado
 *   - en otro caso                              → rejilla a múltiplos de
 *     `target` desde `start` (k = 1, 2, …), excluyendo los que no caben.
 *
 * La rejilla garantiza que:
 *   - el primer montante está a `target` del obstáculo izquierdo,
 *   - el último está como mucho a `target` (+tolerancia) del derecho.
 *
 * `rebalanceCenter = true` aplica la regla "un montante al medio del gap
 * cuando no caben dos a `target`". Se usa para montantes largos.
 * `rebalanceCenter = false` mantiene la rejilla estricta (usado para
 * montantes cortos, opción "primer corto a `target` de la jamba").
 */
function distributeInGap(
  start: number,
  end: number,
  studWidth: number,
  target: number,
  rebalanceCenter: boolean,
): number[] {
  const gap = end - start;
  if (gap < target) return [];

  if (rebalanceCenter && gap < 2 * target) {
    return [start + gap / 2];
  }

  const out: number[] = [];
  const maxK = Math.floor((gap - studWidth) / target);
  for (let k = 1; k <= maxK; k++) {
    const x = start + k * target;
    if (x + studWidth <= end + OBSTACLE_TOUCH_TOLERANCE_M) {
      out.push(x);
    }
  }
  return out;
}

function makeLongStuds(panel: PanelState, w: SectionWidths): FramingPiece[] {
  const out: FramingPiece[] = [];
  const yStart = w.durmiente;
  const length = panel.height - w.durmiente - w.testero;
  const sec = panel.sections.largo;
  const target = panel.maxSpacing;

  const obstacles = collectLongStudObstacles(panel, w);
  const obstaclesOrdered = panel.invertSpacing ? [...obstacles].reverse() : obstacles;

  let counter = 0;
  for (let i = 0; i < obstaclesOrdered.length - 1; i++) {
    const prev = obstaclesOrdered[i];
    const next = obstaclesOrdered[i + 1];
    const xs = distributeInGap(prev.endX, next.startX, w.largo, target, true);
    for (const x of xs) {
      counter += 1;
      out.push({
        id: `montante-largo-${counter}`,
        type: 'montante-largo',
        name: `Montante Largo (X=${x.toFixed(2)}m)`,
        x,
        y: yStart,
        w: w.largo,
        h: length,
        length,
        sec_b: sec.b,
        sec_h: sec.h,
      });
    }
  }

  return out;
}

function makeShortStuds(panel: PanelState, w: SectionWidths): FramingPiece[] {
  const out: FramingPiece[] = [];
  const sec = panel.sections.corto;
  const target = panel.maxSpacing;

  panel.openings.forEach((op, idx) => {
    const xs = distributeInGap(op.x, op.x + op.w, w.corto, target, false);

    for (const x of xs) {
      // ── Tramo superior (sobre el dintel)
      const ySup = op.y + op.h + w.dintel;
      const hSup = panel.height - w.testero - ySup;
      if (hSup > 0) {
        out.push({
          id: `montante-corto-sup-${op.id}-${x.toFixed(3)}`,
          type: 'montante-corto-sup',
          name: `Montante Corto Sup. (Hueco ${idx + 1}, X=${x.toFixed(2)}m)`,
          x,
          y: ySup,
          w: w.corto,
          h: hSup,
          length: hSup,
          sec_b: sec.b,
          sec_h: sec.h,
        });
      }

      // ── Tramo inferior (bajo el alfeizar, solo ventanas con antepecho)
      if (op.type === 'ventana' && op.y > 0) {
        const yInf = w.durmiente;
        const hInf = op.y - w.alfeizar - yInf;
        if (hInf > 0) {
          out.push({
            id: `montante-corto-inf-${op.id}-${x.toFixed(3)}`,
            type: 'montante-corto-inf',
            name: `Montante Corto Inf. (Hueco ${idx + 1}, X=${x.toFixed(2)}m)`,
            x,
            y: yInf,
            w: w.corto,
            h: hInf,
            length: hInf,
            sec_b: sec.b,
            sec_h: sec.h,
          });
        }
      }
    }
  });

  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// API pública
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Genera todas las piezas estructurales del panel, en el orden constructivo
 * (durmiente, testero, bordes, jambas/dinteles/alfeizares por hueco,
 * montantes largos modulares, montantes cortos).
 *
 * Es 100 % puro: misma entrada → misma salida, sin efectos.
 */
export function generateFramingLayout(panel: PanelState): FramingPiece[] {
  const w = widthsFromSections(panel.sections);
  const pieces: FramingPiece[] = [];

  pieces.push(makeDurmiente(panel, w));
  pieces.push(makeTestero(panel, w));
  pieces.push(...makeEdgeStuds(panel, w));

  panel.openings.forEach((op, idx) => {
    pieces.push(...makeOpeningFraming(op, idx, panel, w));
  });

  pieces.push(...makeLongStuds(panel, w));
  pieces.push(...makeShortStuds(panel, w));

  return pieces;
}

/** Cuenta piezas por tipo (útil para mostrar resumen en la UI). */
export function countByType(pieces: FramingPiece[]): Record<string, number> {
  return pieces.reduce<Record<string, number>>((acc, p) => {
    acc[p.type] = (acc[p.type] ?? 0) + 1;
    return acc;
  }, {});
}
