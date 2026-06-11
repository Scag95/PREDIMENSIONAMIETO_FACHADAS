/**
 * Propiedades resistentes de la madera según EN 338:2016 (madera aserrada) y
 * EN 14080 (madera laminada encolada), valores característicos al 5º percentil
 * (k) o medio (mean) según corresponda.
 *
 * - Resistencia (f_*) en N/mm²
 * - Rigidez elástica (E_*, G) en kN/mm²
 * - Densidad (ρ) en kg/m³
 *
 * Fuente: UNE-EN 338:2016, tabla 1 (clases C/D) y tabla 2 (clases GL).
 *
 * Esta app soporta 6 materiales (C18, C22, C24, C30, GL24h, GL28h) para
 * cálculo interno, pero el panel de usuario muestra los 4 más comunes
 * (C18, C22, C24, GL24h) — los demás quedan disponibles en el catálogo
 * del solver.
 */

import type { WoodMaterial } from '../types';

export interface WoodMaterialProperties {
  // ── Resistencia característica (N/mm²) ────────────────────────────────────
  /** Flexión (bending). */
  fm_k: number;
  /** Tracción paralela a la fibra. */
  ft0_k: number;
  /** Tracción perpendicular a la fibra. */
  ft90_k: number;
  /** Compresión paralela a la fibra. */
  fc0_k: number;
  /** Compresión perpendicular a la fibra. */
  fc90_k: number;
  /** Cortante (shear). */
  fv_k: number;
  // ── Rigidez elástica (kN/mm²) ─────────────────────────────────────────────
  /** Módulo de elasticidad paralelo, valor medio. */
  E0_mean: number;
  /** Módulo de elasticidad paralelo, percentil 5 (cálculo deformación). */
  E0_05: number;
  /** Módulo de elasticidad perpendicular, valor medio. */
  E90_mean: number;
  /** Módulo de cortante, valor medio. */
  G_mean: number;
  // ── Densidad (kg/m³) ──────────────────────────────────────────────────────
  /** Densidad característica. */
  rho_k: number;
  /** Densidad media. */
  rho_mean: number;
}

/**
 * Tabla completa de propiedades. Las claves coinciden con `WoodMaterial`.
 */
export const WOOD_PROPERTIES: Record<WoodMaterial, WoodMaterialProperties> = {
  // ── Madera aserrada (Coniferous, EN 338 tabla 1) ──────────────────────────
  C18: {
    fm_k: 18, ft0_k: 11, ft90_k: 0.5, fc0_k: 18, fc90_k: 2.2, fv_k: 3.0,
    E0_mean: 9.0, E0_05: 6.0, E90_mean: 0.30, G_mean: 0.56,
    rho_k: 320, rho_mean: 380,
  },
  C22: {
    fm_k: 22, ft0_k: 13, ft90_k: 0.5, fc0_k: 20, fc90_k: 2.4, fv_k: 3.0,
    E0_mean: 10.0, E0_05: 6.7, E90_mean: 0.33, G_mean: 0.63,
    rho_k: 340, rho_mean: 410,
  },
  C24: {
    fm_k: 24, ft0_k: 14, ft90_k: 0.5, fc0_k: 21, fc90_k: 2.5, fv_k: 3.0,
    E0_mean: 11.0, E0_05: 7.4, E90_mean: 0.37, G_mean: 0.69,
    rho_k: 350, rho_mean: 420,
  },
  C30: {
    fm_k: 30, ft0_k: 18, ft90_k: 0.5, fc0_k: 23, fc90_k: 2.7, fv_k: 3.0,
    E0_mean: 12.0, E0_05: 8.0, E90_mean: 0.40, G_mean: 0.75,
    rho_k: 380, rho_mean: 460,
  },
  // ── Madera laminada encolada homogénea (EN 14080, EN 338 tabla 2) ─────────
  GL24h: {
    fm_k: 24, ft0_k: 19.5, ft90_k: 0.5, fc0_k: 24, fc90_k: 2.4, fv_k: 3.0,
    E0_mean: 11.5, E0_05: 9.4, E90_mean: 0.32, G_mean: 0.72,
    rho_k: 385, rho_mean: 450,
  },
  GL28h: {
    fm_k: 28, ft0_k: 22.3, ft90_k: 0.5, fc0_k: 28, fc90_k: 2.7, fv_k: 3.0,
    E0_mean: 12.6, E0_05: 10.2, E90_mean: 0.39, G_mean: 0.78,
    rho_k: 425, rho_mean: 480,
  },
};

/**
 * Materiales que se muestran en el panel de usuario (UI tabs).
 * Los 4 más comunes para predimensionado de fachadas. El resto
 * (C30, GL28h) siguen disponibles en el solver.
 */
export const VISIBLE_MATERIALS: readonly WoodMaterial[] = [
  'C18',
  'C22',
  'C24',
  'GL24h',
] as const;

/** Tipo visual de cada material (para colorear tarjetas). */
export type MaterialKind = 'softwood' | 'glulam';

export const MATERIAL_KIND: Record<WoodMaterial, MaterialKind> = {
  C18: 'softwood',
  C22: 'softwood',
  C24: 'softwood',
  C30: 'softwood',
  GL24h: 'glulam',
  GL28h: 'glulam',
};

export const MATERIAL_KIND_LABEL: Record<MaterialKind, string> = {
  softwood: 'Madera aserrada',
  glulam: 'Madera laminada encolada',
};

/**
 * Definición declarativa de filas para la tabla de propiedades.
 * Cada fila lleva etiqueta, valor formateado y la nota donde se usa.
 * Mantener esto aquí hace que la tabla sea fácil de ampliar o
 * internacionalizar.
 */
export interface PropertyRow {
  key: keyof WoodMaterialProperties;
  label: string;
  unit: string;
  /** Categoría para agrupar visualmente. */
  group: 'resistance' | 'stiffness' | 'density';
  /** Pequeña nota sobre para qué se usa. */
  usage: string;
}

export const PROPERTY_ROWS: readonly PropertyRow[] = [
  // Resistencia
  { key: 'fm_k',    label: 'f_m,k',    unit: 'N/mm²', group: 'resistance', usage: 'Resistencia a flexión (cálculo ELU viga)' },
  { key: 'ft0_k',   label: 'f_t,0,k',  unit: 'N/mm²', group: 'resistance', usage: 'Tracción paralela (piezas a tracción axial)' },
  { key: 'ft90_k',  label: 'f_t,90,k', unit: 'N/mm²', group: 'resistance', usage: 'Tracción perpendicular (apoyos, anclajes)' },
  { key: 'fc0_k',   label: 'f_c,0,k',  unit: 'N/mm²', group: 'resistance', usage: 'Compresión paralela (montantes cargados axial)' },
  { key: 'fc90_k',  label: 'f_c,90,k', unit: 'N/mm²', group: 'resistance', usage: 'Compresión perpendicular (apoyo sobre durmiente)' },
  { key: 'fv_k',    label: 'f_v,k',    unit: 'N/mm²', group: 'resistance', usage: 'Cortante (cálculo ELU a cortante)' },
  // Rigidez
  { key: 'E0_mean', label: 'E_0,mean', unit: 'kN/mm²', group: 'stiffness', usage: 'Módulo E medio (cálculo flecha, frecuencias)' },
  { key: 'E0_05',   label: 'E_0,05',   unit: 'kN/mm²', group: 'stiffness', usage: 'Módulo E percentil 5 (cálculo deformación final)' },
  { key: 'E90_mean',label: 'E_90,mean',unit: 'kN/mm²', group: 'stiffness', usage: 'Módulo E transversal' },
  { key: 'G_mean',  label: 'G_mean',   unit: 'kN/mm²', group: 'stiffness', usage: 'Módulo de cortante' },
  // Densidad
  { key: 'rho_k',     label: 'ρ_k',     unit: 'kg/m³', group: 'density', usage: 'Densidad característica (peso propio + acciones)' },
  { key: 'rho_mean',  label: 'ρ_mean',  unit: 'kg/m³', group: 'density', usage: 'Densidad media (cálculo de peso propio)' },
] as const;

/** Helper para obtener el valor de una fila formateado. */
export function getPropertyValue(
  material: WoodMaterial,
  row: PropertyRow,
): number {
  return WOOD_PROPERTIES[material][row.key];
}
