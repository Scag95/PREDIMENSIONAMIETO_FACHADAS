/**
 * Helpers de formato — números, unidades, dimensiones de sección.
 *
 * Convenciones del proyecto:
 *  - Longitudes geométricas (panel, huecos): METROS.
 *  - Dimensiones de sección (b, h):           MILÍMETROS.
 *  - Ratios:                                   adimensionales, se muestran como %.
 *  - Esfuerzos:                                kN y kN·m (lo que devuelve el solver).
 *
 * Todas las funciones son puras: misma entrada → misma salida, sin efectos.
 */

const localeES = 'es-ES';

/** Redondea a un número fijo de decimales sin generar "1.10" → "1.1". */
export function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** "1.20" — siempre dos decimales para longitudes en metros. */
export function fmtMeters(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(decimals);
}

/** "1.20 m" — metros con sufijo. */
export function fmtMetersLabel(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return `${value.toFixed(decimals)} m`;
}

/** "1 200" — milímetros redondeados, separador de miles es-ES. */
export function fmtMillimeters(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString(localeES);
}

/** "1 200 mm" — milímetros con sufijo. */
export function fmtMillimetersLabel(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${fmtMillimeters(value)} mm`;
}

/** "90×140" — formato canónico de una sección. */
export function fmtSection(b: number, h: number): string {
  return `${Math.round(b)}×${Math.round(h)}`;
}

/** "90×140 mm" — sección con sufijo. */
export function fmtSectionLabel(b: number, h: number): string {
  return `${fmtSection(b, h)} mm`;
}

/** "0.87" (ratio < 1) o "1.12" (ratio > 1). Tres decimales por defecto. */
export function fmtRatio(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(decimals);
}

/** "87 %" — ratio como porcentaje entero. */
export function fmtPercent(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${Math.round(value * 100)} %`;
}

/** Convierte mm → m con buen redondeo (3 decimales). */
export function mmToM(mm: number): number {
  return round(mm / 1000, 3);
}

/** Convierte m → mm con buen redondeo (entero). */
export function mToMm(m: number): number {
  return Math.round(m * 1000);
}

/**
 * Convierte una semilla de string a un id numérico estable corto (1..999),
 * usado para etiquetar nodos de pieza ("N42") en diagramas sin colisiones
 * frecuentes. Es el mismo algoritmo que estaba inline en App.tsx.
 */
export function hashToShortId(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return (Math.abs(hash) % 999) + 1;
}

/** Etiqueta de nodo para una pieza: "N42" (start) o "N57" (end). */
export function pieceNodeLabel(pieceName: string, isEnd: boolean): string {
  if (!pieceName) return isEnd ? 'N2' : 'N1';
  const seed = pieceName + (isEnd ? '_end' : '_start');
  return `N${hashToShortId(seed)}`;
}
