/**
 * Cálculos de viento según CTE DB-SE-AE (acción del viento).
 *
 * qe = qb · ce · cp
 *   qb : presión dinámica del viento [kN/m²], depende de la zona eólica.
 *   ce : coeficiente de exposición — función de la altura z y la aspereza.
 *   cp : coeficiente de presión exterior (típico 0.8 en zona A).
 *
 * ce(z) = F · (F + 7·k)        con F = k · ln( max(z, zmin) / z0 )
 *
 * Todas las funciones son puras y no dependen de React.
 */

import type { TerrainCategory, WindZone } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Tablas normativas (CTE DB-SE-AE)
// ─────────────────────────────────────────────────────────────────────────────

/** Presión dinámica del viento qb [kN/m²] por zona eólica. */
export const QB_BY_ZONE: Record<WindZone, number> = {
  A: 0.42,
  B: 0.45,
  C: 0.52,
};

/** Parámetros del coeficiente de exposición por grado de aspereza del entorno. */
export interface AspereParams {
  /** k — coeficiente del terreno. */
  k: number;
  /** z₀ — longitud de rugosidad (m). */
  z0: number;
  /** zmin — altura mínima a considerar (m). */
  zmin: number;
}

export const ASPEREZA: Record<TerrainCategory, AspereParams> = {
  I: { k: 0.156, z0: 0.003, zmin: 1.0 },
  II: { k: 0.17, z0: 0.01, zmin: 2.0 },
  III: { k: 0.19, z0: 0.05, zmin: 5.0 },
  IV: { k: 0.22, z0: 0.2, zmin: 8.0 },
  V: { k: 0.24, z0: 1.0, zmin: 16.0 },
};

/** Descripción legible de cada grado de aspereza para la UI. */
export const ASPEREZA_LABEL: Record<TerrainCategory, string> = {
  I: 'I · Borde del mar, lagos extensos',
  II: 'II · Campo abierto sin obstáculos',
  III: 'III · Zona rural con pocos obstáculos',
  IV: 'IV · Zona urbana / industrial',
  V: 'V · Centros urbanos con edificios altos',
};

// ─────────────────────────────────────────────────────────────────────────────
// Defaults del proyecto
// ─────────────────────────────────────────────────────────────────────────────

export const DEFAULT_WIND_ZONE: WindZone = 'A';
export const DEFAULT_TERRAIN: TerrainCategory = 'IV';
/** Cp fijo = 1.2 (zona de presión A en fachadas, CTE DB-SE-AE). */
export const DEFAULT_CP = 1.2;
/** Altura máxima del edificio por defecto, en metros. */
export const DEFAULT_BUILDING_HEIGHT_M = 10.0;
/** Carga muerta adicional por defecto, en kg/m². */
export const DEFAULT_ADDITIONAL_DEAD_LOAD_KGM2 = 62;
/** Flecha admisible: vano / 200. */
export const DEFAULT_DEFLECTION_LIMIT_DENOM = 200;
/** Clase de servicio CTE fija en este proyecto. */
export const FIXED_SERVICE_CLASS = 2 as const;

// ─────────────────────────────────────────────────────────────────────────────
// Funciones de cálculo
// ─────────────────────────────────────────────────────────────────────────────

export interface WindCalc {
  qb: number;
  k: number;
  z0: number;
  zmin: number;
  /** F = k · ln(max(z, zmin) / z₀). */
  F: number;
  /** Coeficiente de exposición ce(z). */
  ce: number;
  /** Presión del viento qe = qb · ce · cp [kN/m²]. */
  qe: number;
}

export interface WindInput {
  zone: WindZone;
  terrain: TerrainCategory;
  cp: number;
  /** Altura máxima del edificio para acotar z. */
  buildingHeight: number;
}

/**
 * Calcula los parámetros de viento a una altura `z` (en metros) sobre rasante,
 * para una zona, aspereza y coeficiente de presión dados.
 *
 * `z` se recorta a `[0, buildingHeight]` antes del cálculo.
 */
export function windAtHeight(input: WindInput, z: number): WindCalc {
  const qb = QB_BY_ZONE[input.zone] ?? QB_BY_ZONE.A;
  const asp = ASPEREZA[input.terrain] ?? ASPEREZA.IV;
  const { k, z0, zmin } = asp;

  const zClamped = Math.max(0, Math.min(input.buildingHeight, z));
  const F = k * Math.log(Math.max(zClamped, zmin) / z0);
  const ce = F * (F + 7 * k);
  const qe = qb * ce * input.cp;

  return { qb, k, z0, zmin, F, ce, qe };
}

/** Atajo: presión qe en kN/m² a una altura dada. */
export function windPressure(input: WindInput, z: number): number {
  return windAtHeight(input, z).qe;
}

/** Atajo: coeficiente de exposición ce a una altura dada. */
export function exposureCoefficient(input: WindInput, z: number): number {
  return windAtHeight(input, z).ce;
}

/**
 * Devuelve la qe máxima del panel evaluada en su altura máxima (worst case),
 * útil para predimensionar de forma conservadora.
 */
export function maxWindPressure(input: WindInput): number {
  return windPressure(input, input.buildingHeight);
}
