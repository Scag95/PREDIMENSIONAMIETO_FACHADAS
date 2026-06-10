/**
 * Geometría 3D: proyección isométrica del panel y sus piezas.
 *
 * Las cámaras, la rotación y el zoom se reciben como un objeto `Camera3D`
 * para que estas funciones sean puras y no dependan del estado de React.
 *
 * Equivale a las funciones inline en App.tsx:
 *   - project3D                  → project3D(camera, pt)
 *   - getRotatedZ                → rotatedZ(camera, x, y, z)
 *   - getPieceFaces              → pieceFaces(sections, camera, piece)
 *   - getSorted3DLayout          → sortedRenderableFaces(pieces, sections, camera)
 *   - getPieceAxisLine3D / *Line → pieceAxisLine3D(panel, piece), pieceAxisLine2D(camera, panel, piece)
 *   - getOpeningOutlinePoints    → openingOutlinePoints(camera, opening)
 */

import type {
  Face3D,
  FramingPiece,
  Opening,
  PanelState,
  PieceType,
  Point2D,
  Point3D,
  Sections,
} from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Cámara 3D
// ─────────────────────────────────────────────────────────────────────────────

/** Parámetros de la cámara y del lienzo SVG necesarios para `project3D`. */
export interface Camera3D {
  /** Rotación vertical (inclinación) en grados — rango típico [-45, 45]. */
  rotX: number;
  /** Rotación horizontal en grados — rango típico [-80, 80]. */
  rotY: number;
  /** Zoom adicional del usuario, multiplicativo (1.0 = sin zoom). */
  userZoom: number;
  /** Pan en píxeles SVG. */
  panOffset: Point2D;
  /** Tamaño del lienzo SVG. */
  svgWidth: number;
  svgHeight: number;
  /** Padding interno antes de calcular el zoom base. */
  padding: number;
  /** Dimensiones del panel en metros (para centrar la proyección). */
  panelWidth: number;
  panelHeight: number;
}

/** Crea una cámara con valores por defecto razonables. */
export function defaultCamera(panelWidth = 5, panelHeight = 3): Camera3D {
  return {
    rotX: 15,
    rotY: -20,
    userZoom: 1.0,
    panOffset: { x: 0, y: 0 },
    svgWidth: 800,
    svgHeight: 600,
    padding: 50,
    panelWidth,
    panelHeight,
  };
}

/** Zoom base que encaja el panel dentro del lienzo SVG con el padding dado. */
export function baseZoom(camera: Camera3D): number {
  return (
    Math.min(
      (camera.svgWidth - 2 * camera.padding) / camera.panelWidth,
      (camera.svgHeight - 2 * camera.padding) / camera.panelHeight,
    ) * 0.95
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Proyección 3D → 2D
// ─────────────────────────────────────────────────────────────────────────────

const DEG2RAD = Math.PI / 180;

/** Proyecta un punto 3D del panel al lienzo SVG. */
export function project3D(camera: Camera3D, pt: Point3D): Point2D {
  const radX = camera.rotX * DEG2RAD;
  const radY = camera.rotY * DEG2RAD;

  const dx = pt.x - camera.panelWidth / 2;
  const dy = pt.y - camera.panelHeight / 2;
  const dz = pt.z;

  const x1 = dx * Math.cos(radY) + dz * Math.sin(radY);
  const z1 = -dx * Math.sin(radY) + dz * Math.cos(radY);

  const y2 = dy * Math.cos(radX) - z1 * Math.sin(radX);

  const zoomVal = baseZoom(camera) * camera.userZoom;
  const u = camera.svgWidth / 2 + x1 * zoomVal + camera.panOffset.x;
  const v = camera.svgHeight / 2 - y2 * zoomVal + camera.panOffset.y;

  return { x: u, y: v };
}

/** Devuelve la coordenada Z rotada usada para el algoritmo del pintor. */
export function rotatedZ(camera: Camera3D, x: number, y: number, z: number): number {
  const radX = camera.rotX * DEG2RAD;
  const radY = camera.rotY * DEG2RAD;

  const dx = x - camera.panelWidth / 2;
  const dy = y - camera.panelHeight / 2;
  const dz = z;

  const z1 = -dx * Math.sin(radY) + dz * Math.cos(radY);
  const z2 = dy * Math.sin(radX) + z1 * Math.cos(radX);
  return z2;
}

// ─────────────────────────────────────────────────────────────────────────────
// Caras 3D de una pieza
// ─────────────────────────────────────────────────────────────────────────────

/** Multiplicador de profundidad para que la sección 3D se aprecie en la vista. */
export const DEPTH_SCALE = 1.2;

/** Devuelve la profundidad (mm) de la sección que corresponde a un tipo de pieza. */
export function sectionDepthMm(sections: Sections, type: PieceType): number {
  switch (type) {
    case 'durmiente':
      return sections.durmiente.h;
    case 'testero':
      return sections.testero.h;
    case 'jamba':
      return sections.jamba.h;
    case 'dintel':
      return sections.dintel.h;
    case 'alfeizar':
      return sections.alfeizar.h;
    case 'montante-largo':
    case 'borde':
      return sections.largo.h;
    case 'montante-corto-sup':
    case 'montante-corto-inf':
      return sections.corto.h;
    default:
      return 145.0;
  }
}

/** Multiplicador de brillo para cada cara del cubo (algoritmo del pintor). */
export const FACE_SHADING: Record<Face3D['type'], number> = {
  front: 1.0,
  back: 0.65,
  left: 0.82,
  right: 0.88,
  top: 1.15,
  bottom: 0.72,
};

/** Genera las 6 caras 3D de una pieza, proyectadas al SVG. */
export function pieceFaces(
  sections: Sections,
  camera: Camera3D,
  piece: FramingPiece,
): Face3D[] {
  const depthMm = sectionDepthMm(sections, piece.type);
  const dz = (depthMm / 1000.0) * DEPTH_SCALE;

  const x0 = piece.x;
  const x1 = piece.x + piece.w;
  const y0 = piece.y;
  const y1 = piece.y + piece.h;
  const z0 = -dz / 2;
  const z1 = dz / 2;

  const v000 = { x: x0, y: y0, z: z0 };
  const v100 = { x: x1, y: y0, z: z0 };
  const v010 = { x: x0, y: y1, z: z0 };
  const v110 = { x: x1, y: y1, z: z0 };
  const v001 = { x: x0, y: y0, z: z1 };
  const v101 = { x: x1, y: y0, z: z1 };
  const v011 = { x: x0, y: y1, z: z1 };
  const v111 = { x: x1, y: y1, z: z1 };

  const p000 = project3D(camera, v000);
  const p100 = project3D(camera, v100);
  const p010 = project3D(camera, v010);
  const p110 = project3D(camera, v110);
  const p001 = project3D(camera, v001);
  const p101 = project3D(camera, v101);
  const p011 = project3D(camera, v011);
  const p111 = project3D(camera, v111);

  const xc = (x0 + x1) / 2;
  const yc = (y0 + y1) / 2;
  const zc = (z0 + z1) / 2;

  return [
    {
      type: 'front',
      vertices: [p001, p101, p111, p011],
      z_rot: rotatedZ(camera, xc, yc, z1),
      shading: FACE_SHADING.front,
    },
    {
      type: 'back',
      vertices: [p000, p100, p110, p010],
      z_rot: rotatedZ(camera, xc, yc, z0),
      shading: FACE_SHADING.back,
    },
    {
      type: 'left',
      vertices: [p000, p001, p011, p010],
      z_rot: rotatedZ(camera, x0, yc, zc),
      shading: FACE_SHADING.left,
    },
    {
      type: 'right',
      vertices: [p100, p101, p111, p110],
      z_rot: rotatedZ(camera, x1, yc, zc),
      shading: FACE_SHADING.right,
    },
    {
      type: 'top',
      vertices: [p010, p110, p111, p011],
      z_rot: rotatedZ(camera, xc, y1, zc),
      shading: FACE_SHADING.top,
    },
    {
      type: 'bottom',
      vertices: [p000, p100, p101, p001],
      z_rot: rotatedZ(camera, xc, y0, zc),
      shading: FACE_SHADING.bottom,
    },
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// Algoritmo del pintor: ordenar caras para renderizar
// ─────────────────────────────────────────────────────────────────────────────

export interface RenderableFace {
  piece: FramingPiece;
  face: Face3D;
}

/** Prioridad constructiva de cada tipo de pieza (mayor = se pinta encima). */
export function piecePriority(type: PieceType): number {
  switch (type) {
    case 'montante-corto-sup':
    case 'montante-corto-inf':
      return 1;
    case 'dintel':
    case 'alfeizar':
      return 2;
    case 'montante-largo':
    case 'borde':
      return 3;
    case 'jamba':
      return 4;
    case 'testero':
    case 'durmiente':
      return 5;
    default:
      return 0;
  }
}

const faceGroupValue = (type: Face3D['type']): number => {
  if (type === 'back') return 1;
  if (type === 'front') return 3;
  return 2;
};

/**
 * Devuelve todas las caras de todas las piezas ordenadas por el algoritmo
 * del pintor: primero las traseras, luego laterales (por z_rot), luego frontales
 * desempatadas por prioridad constructiva.
 */
export function sortedRenderableFaces(
  pieces: FramingPiece[],
  sections: Sections,
  camera: Camera3D,
): RenderableFace[] {
  const allFaces: RenderableFace[] = [];

  for (const piece of pieces) {
    for (const face of pieceFaces(sections, camera, piece)) {
      allFaces.push({ piece, face });
    }
  }

  allFaces.sort((a, b) => {
    const groupA = faceGroupValue(a.face.type);
    const groupB = faceGroupValue(b.face.type);

    if (groupA !== groupB) return groupA - groupB;

    // En grupos back y front, ordenar estrictamente por prioridad constructiva.
    if (groupA === 1 || groupA === 3) {
      const pA = piecePriority(a.piece.type);
      const pB = piecePriority(b.piece.type);
      if (pA !== pB) return pA - pB;
    }

    return a.face.z_rot - b.face.z_rot;
  });

  return allFaces;
}

// ─────────────────────────────────────────────────────────────────────────────
// Ejes y contornos
// ─────────────────────────────────────────────────────────────────────────────

/** Ancho tributario (m) de un montante vertical dentro del panel. */
export function tributaryWidth(
  piece: FramingPiece,
  allPieces: FramingPiece[],
  panelWidth: number,
): number {
  if (
    piece.type === 'durmiente' ||
    piece.type === 'testero' ||
    piece.type === 'dintel' ||
    piece.type === 'alfeizar'
  ) {
    return 0;
  }

  const isShort = piece.type.startsWith('montante-corto');
  const verticalPieces = allPieces
    .filter((p) => {
      if (
        p.type === 'durmiente' ||
        p.type === 'testero' ||
        p.type === 'dintel' ||
        p.type === 'alfeizar'
      )
        return false;
      const pIsShort = p.type.startsWith('montante-corto');
      return isShort === pIsShort;
    })
    .sort((a, b) => a.x - b.x);

  const idx = verticalPieces.findIndex((p) => p.id === piece.id);
  if (idx === -1) return 0;

  const x_left =
    idx > 0
      ? verticalPieces[idx - 1].x + verticalPieces[idx - 1].w / 2
      : 0;
  const x_right =
    idx < verticalPieces.length - 1
      ? verticalPieces[idx + 1].x + verticalPieces[idx + 1].w / 2
      : panelWidth;

  const center = piece.x + piece.w / 2;
  return center - x_left + (x_right - center);
}

/** Eje 3D (en coords del panel) de una pieza estructural. */
export function pieceAxisLine3D(
  panel: PanelState,
  piece: FramingPiece,
): { start: Point3D; end: Point3D } {
  const s = panel.sections;
  const w_durmiente = s.durmiente.b / 1000.0;
  const w_testero = s.testero.b / 1000.0;
  const w_jamba = s.jamba.b / 1000.0;
  const w_dintel = s.dintel.b / 1000.0;
  const w_alfeizar = s.alfeizar.b / 1000.0;
  const w_borde = s.largo.b / 1000.0;

  const dx = piece.w;
  const dy = piece.h;
  const x0 = piece.x;
  const x1 = piece.x + dx;
  const y0 = piece.y;
  const y1 = piece.y + dy;
  const xc = (x0 + x1) / 2;
  const yc = (y0 + y1) / 2;

  switch (piece.type) {
    case 'durmiente':
      return {
        start: { x: w_borde / 2, y: w_durmiente / 2, z: 0 },
        end: { x: panel.width - w_borde / 2, y: w_durmiente / 2, z: 0 },
      };
    case 'testero':
      return {
        start: { x: w_borde / 2, y: panel.height - w_testero / 2, z: 0 },
        end: { x: panel.width - w_borde / 2, y: panel.height - w_testero / 2, z: 0 },
      };
    case 'montante-largo':
    case 'borde':
    case 'jamba':
      return {
        start: { x: xc, y: w_durmiente / 2, z: 0 },
        end: { x: xc, y: panel.height - w_testero / 2, z: 0 },
      };
    case 'dintel':
      return {
        start: { x: x0 - w_jamba / 2, y: yc, z: 0 },
        end: { x: x1 + w_jamba / 2, y: yc, z: 0 },
      };
    case 'alfeizar':
      return {
        start: { x: x0 - w_jamba / 2, y: yc, z: 0 },
        end: { x: x1 + w_jamba / 2, y: yc, z: 0 },
      };
    case 'montante-corto-sup':
      return {
        start: { x: xc, y: y0 - w_dintel / 2, z: 0 },
        end: { x: xc, y: panel.height - w_testero / 2, z: 0 },
      };
    case 'montante-corto-inf':
      return {
        start: { x: xc, y: w_durmiente / 2, z: 0 },
        end: { x: xc, y: y1 + w_alfeizar / 2, z: 0 },
      };
    default:
      // Fallback genérico — usar la dimensión más larga.
      if (dx > dy) {
        return {
          start: { x: x0, y: yc, z: 0 },
          end: { x: x1, y: yc, z: 0 },
        };
      }
      return {
        start: { x: xc, y: y0, z: 0 },
        end: { x: xc, y: y1, z: 0 },
      };
  }
}

/** Eje 2D proyectado al SVG. */
export function pieceAxisLine2D(
  camera: Camera3D,
  panel: PanelState,
  piece: FramingPiece,
): { start: Point2D; end: Point2D } {
  const axis = pieceAxisLine3D(panel, piece);
  return {
    start: project3D(camera, axis.start),
    end: project3D(camera, axis.end),
  };
}

/** Polígono (puntos SVG "x,y x,y ...") del contorno de un hueco proyectado. */
export function openingOutlinePoints(camera: Camera3D, opening: Opening): string {
  const p00 = project3D(camera, { x: opening.x, y: opening.y, z: 0 });
  const p10 = project3D(camera, { x: opening.x + opening.w, y: opening.y, z: 0 });
  const p11 = project3D(camera, {
    x: opening.x + opening.w,
    y: opening.y + opening.h,
    z: 0,
  });
  const p01 = project3D(camera, { x: opening.x, y: opening.y + opening.h, z: 0 });
  return `${p00.x},${p00.y} ${p10.x},${p10.y} ${p11.x},${p11.y} ${p01.x},${p01.y}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Colores (usados en el visor 3D)
// ─────────────────────────────────────────────────────────────────────────────

/** Tabla HSL precalculada para los hex usados por el visor. */
const HEX_TO_HSL: Record<string, { h: number; s: number; l: number }> = {
  '#df9c2c': { h: 37, s: 74, l: 52 },
  '#64748b': { h: 215, s: 16, l: 47 },
  '#10b981': { h: 161, s: 84, l: 39 },
  '#f97316': { h: 24, s: 96, l: 53 },
  '#15c2ec': { h: 191, s: 84, l: 50 },
  '#a855f7': { h: 270, s: 91, l: 65 },
  'var(--primary)': { h: 35, s: 80, l: 55 },
};

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  return HEX_TO_HSL[hex] ?? { h: 0, s: 0, l: 100 };
}

/** Aplica un multiplicador de luminosidad a un color y devuelve `hsl(...)`. */
export function shadedColor(hex: string, shadingMultiplier: number): string {
  const { h, s, l } = hexToHsl(hex);
  const newL = Math.max(5, Math.min(95, l * shadingMultiplier));
  return `hsl(${h}, ${s}%, ${newL}%)`;
}

/** Color base por tipo de pieza (igual que el visor 3D original). */
export function pieceBaseColor(type: PieceType, isSelected: boolean): string {
  if (isSelected) return 'var(--primary)';

  switch (type) {
    case 'durmiente':
    case 'testero':
      return '#df9c2c';
    case 'borde':
      return '#64748b';
    case 'jamba':
      return '#10b981';
    case 'dintel':
    case 'alfeizar':
      return '#f97316';
    case 'montante-largo':
      return '#15c2ec';
    case 'montante-corto-sup':
    case 'montante-corto-inf':
      return '#a855f7';
    default:
      return '#ffffff';
  }
}
