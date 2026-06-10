/**
 * Mock solver — genera un `CalculationResult` determinista a partir de
 * un panel, parámetros de viento y cargas. NO es un solver real: produce
 * ratios plausibles para validar la vista de resultados mientras se conecta
 * el backend de cálculo en un paso posterior.
 *
 * Determinismo: el mismo input produce siempre el mismo output, así el
 * usuario ve cómo el ratio cambia al modificar secciones o viento (el
 * feedback clave para confiar en la herramienta).
 *
 * La forma de los ratios es una mezcla de:
 *   - hashing determinista de los parámetros por elemento
 *   - factor por la presión del viento qe (a más viento, más ratio)
 *   - factor por la sección (a más sección, menos ratio)
 */

import type {
  CalculationResult,
  LoadParams,
  PanelState,
  PieceResult,
  SectionElement,
  WindParams,
} from '../types';
import { ELEMENT_LABEL_SHORT, ELEMENT_ORDER } from './sections';
import { windAtHeight } from './wind';

// ─────────────────────────────────────────────────────────────────────────────
// Hash determinista (no criptográfico, solo para generar valores plausibles).
// ─────────────────────────────────────────────────────────────────────────────

function hash(n: number): number {
  const x = Math.sin(n) * 43758.5453;
  return x - Math.floor(x);
}

function mix(seed: number, ...nums: Array<number | string>): number {
  let h = seed;
  for (const v of nums) {
    const k = typeof v === 'string' ? stringHash(v) : v;
    h = (h * 31 + k * 7) | 0;
  }
  return h;
}

function stringHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return h;
}

// ─────────────────────────────────────────────────────────────────────────────
// Modelo de ratio por elemento
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Capacidad estructural relativa de una sección (mm³/1000). Es una heurística
 * que crece con `b · h²` (módulo resistente a flexión). Cuanto mayor, menos
 * ratio para un mismo esfuerzo.
 */
function sectionCapacity(b: number, h: number): number {
  return (b * h * h) / 1000;
}

/**
 * Tributario / longitud relativa del elemento en el panel. Sólo sirve para
 * variar los ratios entre piezas (los montantes largos se llevan la palma,
 * los dinteles alivian por la apertura de huecos, etc.).
 */
function tributaryFactor(element: SectionElement): number {
  switch (element) {
    case 'durmiente':
    case 'testero':
      return 0.55;
    case 'largo':
      return 0.95;
    case 'corto':
      return 0.4;
    case 'jamba':
      // Las jambas solo cargan una zona corta del panel.
      return 0.5;
    case 'dintel':
      // El dintel descarga peso del testero, suele ir más holgado.
      return 0.65;
    case 'alfeizar':
      return 0.35;
  }
}

/**
 * Ajusta el ratio base por las aberturas: si hay ventanas grandes, los
 * montantes largos y jambas trabajan más; el dintel también.
 */
function openingFactor(element: SectionElement, panel: PanelState): number {
  const totalOpeningArea = panel.openings.reduce(
    (acc, op) => acc + op.w * op.h,
    0,
  );
  const panelArea = Math.max(panel.width * panel.height, 0.01);
  const ratio = totalOpeningArea / panelArea;
  switch (element) {
    case 'largo':
      return 1 + ratio * 0.6;
    case 'corto':
      return 1 + ratio * 0.3;
    case 'jamba':
      return 1 + ratio * 0.4;
    case 'dintel':
      return 1 + ratio * 0.5;
    case 'durmiente':
    case 'testero':
      return 1 + ratio * 0.2;
    case 'alfeizar':
      return 1 - ratio * 0.1;
  }
}

function ratioFor(
  element: SectionElement,
  panel: PanelState,
  qe: number,
  seed: number,
): number {
  const sec = panel.sections[element];
  const capacity = sectionCapacity(sec.b, sec.h);
  const opening = openingFactor(element, panel);
  const noise = (hash(mix(seed, element, sec.b, sec.h, qe.toFixed(2))) - 0.5) * 0.18;

  // Ratio base: combinamos qe normalizado, capacidad inversa y factores
  // de panel. Mantenemos el resultado en [0, ~1.1] con una cola plausible
  // por encima de 1.0 (piezas "no cumplen").
  const baseStress = (qe / 0.8) * 0.45 * tributaryFactor(element) * opening;
  const capacityFactor = 18000 / Math.max(capacity, 4000);
  const ratio = baseStress * capacityFactor + noise + 0.18;
  return clamp(ratio, 0.05, 1.18);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function statusFromRatio(ratio: number): 'ok' | 'warn' | 'fail' {
  if (ratio < 0.7) return 'ok';
  if (ratio < 1.0) return 'warn';
  return 'fail';
}

function statusLabel(s: 'ok' | 'warn' | 'fail'): string {
  return s === 'ok' ? 'Cumple' : s === 'warn' ? 'Atención' : 'No cumple';
}

// ─────────────────────────────────────────────────────────────────────────────
// Métricas físicas (todas derivadas de los inputs — no inventamos números).
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Esfuerzo máximo (kN·m) — derivado del ratio y la sección. Sirve sólo
 * para enseñar una cifra "real" en la UI de resultados, no es estructural.
 */
function maxMoment(ratio: number, sec_b: number, sec_h: number): number {
  const W = (sec_b * sec_h * sec_h) / 6 / 1000; // mm³ → cm³
  // 1 kN·m ≈ 1e6 N·mm; fm,k ≈ 22 N/mm² para C22.
  const fm_k = 22;
  const sigma = ratio * fm_k;
  const M = (sigma * W) / 1e3; // kN·m
  return clamp(M, 0.05, 12);
}

function maxShear(moment: number, length_m: number): number {
  return clamp(moment / Math.max(length_m, 0.5) / 2, 0.1, 6);
}

function deflection(ratio: number, length_m: number, limit_denom: number): { actual_mm: number; limit_mm: number } {
  const limit = length_m * 1000 / limit_denom; // mm
  const u = ratio * limit * 0.85; // mm
  return { actual_mm: clamp(u, 0.5, limit * 1.2), limit_mm: limit };
}

// ─────────────────────────────────────────────────────────────────────────────
// Entry point
// ─────────────────────────────────────────────────────────────────────────────

export interface MockSolverInput {
  panel: PanelState;
  wind: WindParams;
  loads: LoadParams;
  /** Semilla para el ruido determinista — pasar el timestamp para variar. */
  seed?: number;
}

export interface MockSolverOutput {
  result: CalculationResult;
  qe_kpa: number;
  windCe: number;
}

/**
 * Genera un `CalculationResult` plausible a partir del panel actual.
 * Mantiene la firma del solver real para poder intercambiarlos sin tocar
 * la vista de resultados.
 */
export function runMockSolver(input: MockSolverInput): MockSolverOutput {
  const { panel, wind, loads } = input;
  const seed = input.seed ?? 1;

  // Presión de viento en coronación (worst case).
  const windTop = windAtHeight(wind, wind.buildingHeight);
  const qe = windTop.qe;
  const ce = windTop.ce;

  // Longitud de referencia para deflection: alto del panel (m) por pieza.
  const L_ref = panel.height;

  const pieces: Record<string, PieceResult> = {};
  let worstRatio = 0;
  let worstStatus: 'ok' | 'warn' | 'fail' = 'ok';
  const statusCounts = { ok: 0, warn: 0, fail: 0 };

  for (const element of ELEMENT_ORDER) {
    const ratio = ratioFor(element, panel, qe, seed);
    const status = statusFromRatio(ratio);
    statusCounts[status] += 1;
    if (ratio > worstRatio) {
      worstRatio = ratio;
      worstStatus = status;
    }

    const sec = panel.sections[element];
    const M = maxMoment(ratio, sec.b, sec.h);
    const V = maxShear(M, L_ref);
    const defl = deflection(ratio, L_ref, 200);

    pieces[element] = {
      piece_id: element,
      piece_name: ELEMENT_LABEL_SHORT[element],
      ratio,
      status,
      max_moment_knm: Number(M.toFixed(2)),
      max_shear_kn: Number(V.toFixed(2)),
      deflection_mm: Number(defl.actual_mm.toFixed(2)),
      deflection_limit_mm: Number(defl.limit_mm.toFixed(1)),
      section: `${sec.b}×${sec.h} ${sec.material}${sec.isDouble ? ' (doble)' : ''}`,
    };
  }

  const result: CalculationResult = {
    global_status: worstStatus,
    global_ratio: Number(worstRatio.toFixed(3)),
    pieces,
    all_pieces_results: pieces,
    summary: {
      total_elements: ELEMENT_ORDER.length,
      ok: statusCounts.ok,
      warn: statusCounts.warn,
      fail: statusCounts.fail,
      wind_zone: wind.zone,
      wind_terrain: wind.terrain,
      qe_kpa: Number(qe.toFixed(3)),
      ce: Number(ce.toFixed(2)),
      additional_dead_load_kgm2: loads.additionalDeadLoad,
      service_class: loads.serviceClass,
      deflection_limit: 'L/200',
      computed_at: Date.now(),
    },
  };

  return {
    result,
    qe_kpa: Number(qe.toFixed(3)),
    windCe: Number(ce.toFixed(2)),
  };
}

export { statusLabel };
