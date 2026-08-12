/**
 * Cálculos de viento según CTE DB-SE-AE (acción del viento).
 *
 * Fuentes normativas:
 *  - §3.3.2 y Anexo D, Tabla D.1: presión dinámica básica qb por zona eólica.
 *  - §3.3.3 y Anexo D, Tabla D.2: coeficientes k, L, Z por grado de aspereza.
 *  - §3.3.2, Nota: coeficiente de período de retorno c_r (K=0.2, n=0.5).
 *  - §3.3.4 y Anexo D, Tabla D.3: coeficiente de presión exterior cp por zona
 *    de fachada (A/B/C/D).
 *
 * Fórmula general de la presión de cálculo:
 *
 *     qe = qb · c_r · ce · cp     [kN/m²]
 *
 *     qb  : presión dinámica básica del viento por zona eólica (A/B/C).
 *     c_r : coeficiente de período de retorno (1.0 para T=50 años,
 *           ~1.04 para T=100 años).
 *     ce  : coeficiente de exposición — función de la altura z y la aspereza.
 *     cp  : coeficiente de presión exterior — depende de la zona de
 *           presión en la fachada (A/B/C/D).
 *
 * Coef. de exposición (CTE DB-SE-AE §3.3.3, fórmulas D.2 y D.3):
 *
 *     F  = k · ln( max(z, Z) / L )     (D.3)
 *     ce = F · (F + 7·k)               (D.2)
 *
 *     k, L, Z se leen de `CTE_ENVIRONMENT` (Tabla D.2). Para z < Z se
 *     utiliza Z como argumento del logaritmo, lo que produce una ce
 *     constante igual a ce(Z) en el tramo z ∈ [0, Z).
 *
 * Coef. de período de retorno (CTE DB-SE-AE §3.3.2, Nota):
 *
 *     c_prob = ( (1 − K·ln(−ln(1−p))) / (1 − K·ln(−ln(0.98))) )^n
 *
 *     con K = 0.2, n = 0.5 y p = 1/T.
 *     Para T=50 → c_r = 1.00 (referencia)
 *     Para T=100 → c_r ≈ 1.04
 *
 * Todas las funciones son puras y no dependen de React.
 */

import type {
  ReturnPeriod,
  TerrainCategory,
  WindFacadeZone,
  WindZone,
} from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Tablas normativas (CTE DB-SE-AE)
// ─────────────────────────────────────────────────────────────────────────────

/** Presión dinámica básica del viento qb [kN/m²] por zona eólica. */
export const QB_BY_ZONE: Record<WindZone, number> = {
  A: 0.42,
  B: 0.45,
  C: 0.52,
};

/**
 * Velocidad básica del viento v_b,0 [m/s] por zona eólica (CTE DB-SE-AE
 * tabla D.1). Sirve sólo como dato informativo para el usuario; el
 * cálculo trabaja con qb directamente.
 */
export const VBO_BY_ZONE: Record<WindZone, number> = {
  A: 26,
  B: 27,
  C: 29,
};

/**
 * Coeficiente de presión exterior Cp por zona de presión en fachada.
 * Magnitudes (sin signo) — el cálculo del panel sólo necesita la
 * magnitud porque el panel resiste tanto succión como presión.
 */
export const CP_BY_FACADE_ZONE: Record<WindFacadeZone, number> = {
  A: 1.2, // borde a barlovento (succión máxima)
  B: 0.8, // zona intermedia (succión)
  C: 0.5, // zona central (succión)
  D: 0.7, // cara a barlovento (presión)
};

/** Signo del Cp por zona — útil para mostrar al usuario succión vs presión. */
export const CP_SIGN_BY_FACADE_ZONE: Record<WindFacadeZone, -1 | 1> = {
  A: -1,
  B: -1,
  C: -1,
  D: 1,
};

/**
 * Coeficiente c_r por período de retorno (CTE DB-SE-AE Nota 3.3.2,
 * con K=0.2, n=0.5):
 *   T=50  → 1.00 (referencia normativa)
 *   T=100 → 1.04 (~1.0386, redondeado a 0.01)
 *   T=200 → 1.08
 *   T=500 → 1.16
 */
export const RETURN_PERIOD_CR: Record<ReturnPeriod, number> = {
  50: 1.0,
  100: 1.04,
  200: 1.08,
  500: 1.16,
};

/** Parámetros del coeficiente de exposición por grado de aspereza del entorno. */
export interface CteEnvironmentParams {
  /** k — coeficiente del terreno (adimensional). */
  k: number;
  /** L — longitud de rugosidad (m). */
  L: number;
  /** Z — altura mínima a considerar (m). Para z < Z se usa Z en el logaritmo. */
  Z: number;
}

/**
 * Coeficientes para tipo de entorno según CTE DB-SE-AE §3.3.3,
 * Tabla D.2 (Anexo D). Las fórmulas D.2/D.3 leen los parámetros
 * directamente de esta constante; cualquier cambio de criterio debe
 * venir de una revisión normativa, no de un ajuste ad hoc.
 */
export const CTE_ENVIRONMENT: Record<TerrainCategory, CteEnvironmentParams> = {
  I:   { k: 0.156, L: 0.003, Z: 1.0  },
  II:  { k: 0.17,  L: 0.01,  Z: 1.0  },
  III: { k: 0.19,  L: 0.05,  Z: 2.0  },
  IV:  { k: 0.22,  L: 0.3,   Z: 5.0  },
  V:   { k: 0.24,  L: 1.0,   Z: 10.0 },
};

/** Descripción legible de cada grado de aspereza para la UI. */
export const ASPEREZA_LABEL: Record<TerrainCategory, string> = {
  I: 'I · Borde del mar, lagos extensos',
  II: 'II · Campo abierto sin obstáculos',
  III: 'III · Zona rural con pocos obstáculos',
  IV: 'IV · Zona urbana / industrial',
  V: 'V · Centros urbanos con edificios altos',
};

/** Etiqueta breve por zona de fachada (A/B/C/D). */
export const FACADE_ZONE_LABEL: Record<WindFacadeZone, string> = {
  A: 'A · Borde succión',
  B: 'B · Succión intermedia',
  C: 'C · Succión central',
  D: 'D · Presión barlovento',
};

// ─────────────────────────────────────────────────────────────────────────────
// Defaults del proyecto
// ─────────────────────────────────────────────────────────────────────────────

export const DEFAULT_WIND_ZONE: WindZone = 'A';
export const DEFAULT_TERRAIN: TerrainCategory = 'IV';
export const DEFAULT_FACADE_ZONE: WindFacadeZone = 'A';
export const DEFAULT_RETURN_PERIOD: ReturnPeriod = 100;
/**
 * Cp efectivo por defecto = magnitud de la zona A en fachada.
 * Se sigue exponiendo como `DEFAULT_CP` para compatibilidad.
 */
export const DEFAULT_CP = CP_BY_FACADE_ZONE[DEFAULT_FACADE_ZONE];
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
  cr: number;
  k: number;
  L: number;
  Z: number;
  /** F = k · ln(max(z, Z) / L) — fórmula D.3 del CTE DB-SE-AE. */
  F: number;
  /** Coeficiente de exposición ce(z) = F · (F + 7·k) — fórmula D.2. */
  ce: number;
  cp: number;
  /** Presión del viento qe = qb · c_r · ce · cp [kN/m²]. */
  qe: number;
}

export interface WindInput {
  zone: WindZone;
  terrain: TerrainCategory;
  cp: number;
  facadeZone?: WindFacadeZone;
  returnPeriod?: ReturnPeriod;
  /** Altura máxima del edificio para acotar z. */
  buildingHeight: number;
}

/**
 * Calcula los parámetros de viento a una altura `z` (en metros) sobre rasante.
 *
 * Si `facadeZone` está presente, se usa Cp = CP_BY_FACADE_ZONE[facadeZone]
 * ignorando el `cp` que llegue (la UI puede dejar `cp` por compatibilidad,
 * pero la zona de fachada es la fuente de verdad).
 *
 * Si `returnPeriod` está presente, se usa c_r = RETURN_PERIOD_CR[returnPeriod];
 * en otro caso c_r = 1 (compatibilidad hacia atrás).
 *
 * `z` se recorta a `[0, buildingHeight]` antes del cálculo.
 */
export function windAtHeight(input: WindInput, z: number): WindCalc {
  const qb = QB_BY_ZONE[input.zone] ?? QB_BY_ZONE.A;
  const env = CTE_ENVIRONMENT[input.terrain] ?? CTE_ENVIRONMENT.IV;
  const { k, L, Z } = env;

  const cp =
    input.facadeZone != null
      ? CP_BY_FACADE_ZONE[input.facadeZone]
      : input.cp;
  const cr =
    input.returnPeriod != null
      ? RETURN_PERIOD_CR[input.returnPeriod]
      : 1.0;

  const zClamped = Math.max(0, Math.min(input.buildingHeight, z));
  // D.3: F = k · ln( max(z, Z) / L )
  const F = k * Math.log(Math.max(zClamped, Z) / L);
  // D.2: ce = F · (F + 7·k)
  const ce = F * (F + 7 * k);
  const qe = qb * cr * ce * cp;

  return { qb, cr, k, L, Z, F, ce, cp, qe };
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

// ─────────────────────────────────────────────────────────────────────────────
// Tablas para la UI (cargas detalladas en panel avanzado)
// ─────────────────────────────────────────────────────────────────────────────

export interface WindAltitudeRow {
  /** Altura en metros (acotada a buildingHeight). */
  h: number;
  /** ce(h) con la aspereza activa. */
  ce: number;
  /** qe(h) por cada zona de presión de fachada. */
  qe: Record<WindFacadeZone, number>;
}

export interface WindAltitudeTableInput {
  zone: WindZone;
  terrain: TerrainCategory;
  returnPeriod: ReturnPeriod;
  buildingHeight: number;
  /** Lista de alturas a incluir; se filtra a las ≤ buildingHeight. */
  heights?: number[];
}

const DEFAULT_HEIGHTS_M = [3, 6, 9, 12, 15, 18, 21, 24, 30, 36, 45];

/**
 * Genera la tabla de qe por altura y zona de fachada. La columna `ce`
 * sólo depende de la altura/aspereza. Se filtran las alturas > buildingHeight.
 */
export function buildWindAltitudeTable(
  input: WindAltitudeTableInput,
): WindAltitudeRow[] {
  const heights = (input.heights ?? DEFAULT_HEIGHTS_M)
    .filter((h) => h > 0 && h <= input.buildingHeight + 0.01);
  if (heights.length === 0 || heights[heights.length - 1] < input.buildingHeight) {
    heights.push(input.buildingHeight);
  }
  return heights.map((h) => {
    const base = windAtHeight(
      {
        zone: input.zone,
        terrain: input.terrain,
        returnPeriod: input.returnPeriod,
        cp: 1.0,
        buildingHeight: input.buildingHeight,
      },
      h,
    );
    const qe = {} as Record<WindFacadeZone, number>;
    (Object.keys(CP_BY_FACADE_ZONE) as WindFacadeZone[]).forEach((fz) => {
      qe[fz] = base.qb * base.cr * base.ce * CP_BY_FACADE_ZONE[fz];
    });
    return { h, ce: base.ce, qe };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Mini tabla ce(z) por aspereza (CTE DB-SE-AE tabla 3.4)
// ─────────────────────────────────────────────────────────────────────────────

export interface CeMiniRow {
  /** Altura en metros. */
  h: number;
  /** ce(h) para cada aspereza I‥V. */
  ce: Record<TerrainCategory, number>;
}

const DEFAULT_CE_TABLE_HEIGHTS = [3, 6, 9, 15, 24, 45];

/**
 * Devuelve una mini tabla de ce(z) para las 5 asperezas a unas alturas
 * seleccionadas. Se usa en el panel avanzado como referencia rápida.
 */
export function buildCeMiniTable(heights: number[] = DEFAULT_CE_TABLE_HEIGHTS): CeMiniRow[] {
  return heights.map((h) => {
    const ce = {} as Record<TerrainCategory, number>;
    (Object.keys(CTE_ENVIRONMENT) as TerrainCategory[]).forEach((t) => {
      const { k, L, Z } = CTE_ENVIRONMENT[t];
      const F = k * Math.log(Math.max(h, Z) / L);
      ce[t] = F * (F + 7 * k);
    });
    return { h, ce };
  });
}
