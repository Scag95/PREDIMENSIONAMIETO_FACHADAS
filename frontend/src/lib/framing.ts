/**
 * Motor de framing 2D — genera la lista completa de piezas estructurales
 * (durmiente, testero, montantes de borde, jambas, dinteles, alfeizares,
 * montantes largos modulares y montantes cortos) a partir del `PanelState`.
 *
 * Reemplaza la función `generateFramingLayout(panel)` que estaba inline en
 * App.tsx (líneas 826-1071). La nueva firma devuelve directamente el array
 * en lugar de hacer `setFramingPieces(...)`, para que sea pura y testeable.
 *
 * Unidades:
 *  - Panel y huecos en METROS.
 *  - Secciones en MILÍMETROS, se convierten internamente a metros para
 *    posicionar las piezas en el dibujo.
 */

import type { FramingPiece, Opening, PanelState, Sections } from '../types';

/** Tolerancia geométrica para evitar colisiones entre montantes (m). */
const MIN_STUD_DISTANCE_M = 0.15;
/** Tolerancia para colisiones con bordes de huecos (m). */
const OPENING_EDGE_TOLERANCE_M = 0.005;
/** Tolerancia para evitar montantes cortos pegados a jambas (m). */
const SHORT_STUD_EDGE_TOLERANCE_M = 0.01;
/** Tolerancia mínima para considerar que cabe un montante corto (m). */
const SHORT_STUD_MIN_LENGTH_M = 0.01;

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

function makeLongStuds(panel: PanelState, w: SectionWidths): FramingPiece[] {
  const out: FramingPiece[] = [];
  const yStart = w.durmiente;
  const length = panel.height - w.durmiente - w.testero;
  const sec = panel.sections.largo;

  const numStuds = Math.floor((panel.width - w.borde) / panel.maxSpacing);

  for (let k = 1; k <= numStuds; k++) {
    const xMod = panel.invertSpacing
      ? panel.width - w.borde - k * panel.maxSpacing - w.largo
      : k * panel.maxSpacing;

    // Distancia mínima a montantes de borde
    if (xMod < w.borde + MIN_STUD_DISTANCE_M) continue;
    if (xMod > panel.width - w.borde - w.largo - MIN_STUD_DISTANCE_M) continue;

    // Distancia mínima a jambas de huecos
    let collides = false;
    for (const op of panel.openings) {
      const jambIzqX = op.x - w.jamba;
      const jambDerX = op.x + op.w;
      if (
        Math.abs(xMod - jambIzqX) < MIN_STUD_DISTANCE_M ||
        Math.abs(xMod - jambDerX) < MIN_STUD_DISTANCE_M
      ) {
        collides = true;
        break;
      }
    }
    if (collides) continue;

    // Saltar si cae dentro del rango horizontal de algún hueco
    const insideOpening = panel.openings.some(
      (op) =>
        xMod + w.largo > op.x - OPENING_EDGE_TOLERANCE_M &&
        xMod < op.x + op.w + OPENING_EDGE_TOLERANCE_M,
    );
    if (insideOpening) continue;

    out.push({
      id: `montante-largo-${k}`,
      type: 'montante-largo',
      name: `Montante Largo (X=${xMod.toFixed(2)}m)`,
      x: xMod,
      y: yStart,
      w: w.largo,
      h: length,
      length,
      sec_b: sec.b,
      sec_h: sec.h,
    });
  }

  return out;
}

function makeShortStuds(panel: PanelState, w: SectionWidths): FramingPiece[] {
  const out: FramingPiece[] = [];
  const sec = panel.sections.corto;

  panel.openings.forEach((op, idx) => {
    const numShorts = Math.floor(op.w / panel.maxSpacing);

    for (let k = 1; k <= numShorts; k++) {
      const xCorto = panel.invertSpacing
        ? op.x + op.w - k * panel.maxSpacing - w.corto
        : op.x + k * panel.maxSpacing;

      // Que esté dentro del ancho del hueco con tolerancia
      if (xCorto < op.x + SHORT_STUD_EDGE_TOLERANCE_M) continue;
      if (xCorto > op.x + op.w - w.corto - SHORT_STUD_EDGE_TOLERANCE_M) continue;

      const distToLeftJamb = Math.abs(xCorto - op.x);
      const distToRightJamb = Math.abs(xCorto - (op.x + op.w - w.corto));
      const tooClose =
        distToLeftJamb < MIN_STUD_DISTANCE_M || distToRightJamb < MIN_STUD_DISTANCE_M;

      // ── Tramo superior (sobre el dintel)
      const ySup = op.y + op.h + w.dintel;
      const hSup = panel.height - w.testero - ySup;
      if (hSup > SHORT_STUD_MIN_LENGTH_M && !tooClose) {
        out.push({
          id: `montante-corto-sup-${op.id}-${k}`,
          type: 'montante-corto-sup',
          name: `Montante Corto Sup. (Hueco ${idx + 1}, X=${xCorto.toFixed(2)}m)`,
          x: xCorto,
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
        if (hInf > SHORT_STUD_MIN_LENGTH_M && !tooClose) {
          out.push({
            id: `montante-corto-inf-${op.id}-${k}`,
            type: 'montante-corto-inf',
            name: `Montante Corto Inf. (Hueco ${idx + 1}, X=${xCorto.toFixed(2)}m)`,
            x: xCorto,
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
