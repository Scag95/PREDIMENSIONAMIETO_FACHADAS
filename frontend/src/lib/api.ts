/**
 * Cliente del backend de cálculo (FastAPI en `backend/app/main.py`).
 *
 * La app frontend habla un único endpoint: `POST /calculate`. La forma
 * de entrada/salida es 1:1 con los schemas Pydantic de
 * `backend/app/schemas.py`.
 *
 * Estrategia:
 *   - Construimos un `BackendInput` desde nuestros tipos de dominio
 *     (PanelState / WindParams / LoadParams).
 *   - Mapeamos la respuesta `BackendOutput` a `CalculationResult` (la
 *     forma flexible que consume la vista de resultados).
 *
 * Si el backend no está disponible, devolvemos un `SolverError` y
 * dejamos que la UI decida si cae al mock o muestra el error. La
 * función pública `solveFacade` intenta el backend y, si el host
 * rechaza la conexión, ofrece el mock como fallback controlado.
 */

import type {
  CalculationResult,
  LoadParams,
  PanelState,
  PieceResult,
  WindParams,
} from '../types';
import { CP_BY_FACADE_ZONE, RETURN_PERIOD_CR, windAtHeight } from './wind';
import { runMockSolver } from './mockSolver';
import { ELEMENT_ORDER, ELEMENT_LABEL_SHORT } from './sections';

// ─────────────────────────────────────────────────────────────────────────────
// Configuración
// ─────────────────────────────────────────────────────────────────────────────

/**
 * URL base del backend. Por defecto el dev-server de FastAPI corre en
 * 8000. Se puede sobreescribir con `VITE_SOLVER_URL` en `.env`.
 */
const ENV_URL = (import.meta.env.VITE_SOLVER_URL as string | undefined) ?? '';
export const SOLVER_BASE_URL = (ENV_URL || 'http://127.0.0.1:8000').replace(
  /\/$/,
  '',
);

/** Timeout duro (ms) — el cálculo es local y debería tardar < 1s. */
const FETCH_TIMEOUT_MS = 8_000;

/** Si el backend no responde, ¿usamos el mock como fallback? */
const FALLBACK_TO_MOCK = true;

/**
 * Conversión de unidades: el proyecto trabaja en kg/m² (lo que entiende
 * el usuario), pero el backend espera kN/m² (CTE DB-SE-AE). Aplicamos
 * la conversión canónica 1 kgf = 9.81 N en el adaptador de entrada.
 */
const KG_PER_M2_TO_KPA = 9.81 / 1000;
function kgPerM2ToKpa(kgM2: number): number {
  return Number((kgM2 * KG_PER_M2_TO_KPA).toFixed(4));
}

// ─────────────────────────────────────────────────────────────────────────────
// Errores
// ─────────────────────────────────────────────────────────────────────────────

export class SolverError extends Error {
  readonly kind: 'network' | 'http' | 'validation' | 'parse';
  readonly status?: number;
  readonly detail?: string;

  constructor(
    message: string,
    kind: SolverError['kind'],
    opts: { status?: number; detail?: string } = {},
  ) {
    super(message);
    this.name = 'SolverError';
    this.kind = kind;
    this.status = opts.status;
    this.detail = opts.detail;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Schemas espejo (1:1 con backend/app/schemas.py)
// ─────────────────────────────────────────────────────────────────────────────

interface BackendOpening {
  id: string;
  type: 'ventana' | 'puerta';
  x: number;
  y: number;
  w: number;
  h: number;
}

interface BackendSectionConfig {
  b: number;
  h: number;
  material: string;
  isDouble: boolean;
}

interface BackendSections {
  durmiente: BackendSectionConfig;
  testero: BackendSectionConfig;
  jamba: BackendSectionConfig;
  dintel: BackendSectionConfig;
  alfeizar: BackendSectionConfig;
  largo: BackendSectionConfig;
  corto: BackendSectionConfig;
}

interface BackendInput {
  width: number;
  height: number;
  max_spacing: number;
  invert_spacing: boolean;
  openings: BackendOpening[];
  sections: BackendSections;
  selected_piece_id: string;
  wind_zone: 'A' | 'B' | 'C';
  building_height: number;
  panel_height: number;
  terrain_category: 'I' | 'II' | 'III' | 'IV' | 'V';
  cp_coefficient: number;
  additional_dead_load: number;
  horizontal_live_load: number;
  service_class: 1 | 2 | 3;
}

interface BackendCheckResult {
  ratio: number;
  limit: number;
  actual_value: number;
  design_value: number;
  status: 'PASS' | 'FAIL';
}

interface BackendOutput {
  wind_pressure_qe: number;
  wind_linear_load_pw: number;
  wood_weight_lineal: number;
  dead_load_lineal: number;
  horizontal_point_load_fk: number;
  max_moment: number;
  max_shear: number;
  max_axial: number;
  max_deflection_inst: number;
  max_deflection_fin: number;
  checks: Record<string, BackendCheckResult>;
  overall_status: 'PASS' | 'FAIL';
  diagram_y: number[];
  diagram_M: number[];
  diagram_V: number[];
  diagram_defl: number[];
  all_pieces_results: Record<string, unknown> | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Adaptador de entrada: nuestro dominio → backend
// ─────────────────────────────────────────────────────────────────────────────

function toBackendSection(s: {
  b: number;
  h: number;
  material: string;
  isDouble?: boolean;
}): BackendSectionConfig {
  return {
    b: s.b,
    h: s.h,
    material: s.material,
    isDouble: s.isDouble ?? false,
  };
}

function buildBackendInput(
  panel: PanelState,
  wind: WindParams,
  loads: LoadParams,
): BackendInput {
  // El backend espera un `selected_piece_id` para devolver checks detallados
  // de una pieza concreta. Para la vista global de resultados nos da igual
  // cuál escoja, así que cogemos la primera que tiene la matriz resuelta.
  // Como el backend hace fallback a pieces[0] si no encuentra, podemos
  // enviar cualquier id conocido. Usamos 'durmiente' como referencia estable.
  const selectedPieceId = 'durmiente';

  // El backend calcula `qe = qb · ce · cp_coefficient` y no conoce el factor
  // c_r del período de retorno. Para que la matemática salga igual sin tocar
  // Python, codificamos c_r dentro del cp efectivo:
  //
  //     qb · ce · (cp · c_r) ≡ qb · c_r · ce · cp
  //
  // Es transparente y reversible: si subimos `returnPeriod` en el futuro,
  // sólo cambia el factor c_r aquí.
  const cp = wind.facadeZone
    ? CP_BY_FACADE_ZONE[wind.facadeZone]
    : wind.cp;
  const cr = wind.returnPeriod ? RETURN_PERIOD_CR[wind.returnPeriod] : 1.0;
  const effectiveCp = Number((cp * cr).toFixed(4));

  return {
    width: panel.width,
    height: panel.height,
    max_spacing: panel.maxSpacing,
    invert_spacing: panel.invertSpacing,
    openings: panel.openings.map((o) => ({
      id: o.id,
      type: o.type,
      x: o.x,
      y: o.y,
      w: o.w,
      h: o.h,
    })),
    sections: {
      durmiente: toBackendSection(panel.sections.durmiente),
      testero: toBackendSection(panel.sections.testero),
      jamba: toBackendSection(panel.sections.jamba),
      dintel: toBackendSection(panel.sections.dintel),
      alfeizar: toBackendSection(panel.sections.alfeizar),
      largo: toBackendSection(panel.sections.largo),
      corto: toBackendSection(panel.sections.corto),
    },
    selected_piece_id: selectedPieceId,
    wind_zone: wind.zone,
    building_height: wind.buildingHeight,
    panel_height: panel.height,
    terrain_category: wind.terrain,
    cp_coefficient: effectiveCp,
    additional_dead_load: kgPerM2ToKpa(loads.additionalDeadLoad),
    horizontal_live_load: loads.horizontalLiveLoad,
    service_class: loads.serviceClass,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Adaptador de salida: backend → nuestro CalculationResult
// ─────────────────────────────────────────────────────────────────────────────

/** Mapea "PASS" / "FAIL" del backend a 'ok' | 'warn' | 'fail' de la UI. */
function statusFromBackend(s: 'PASS' | 'FAIL', ratio: number): 'ok' | 'warn' | 'fail' {
  if (s === 'FAIL' || ratio >= 1.0) return 'fail';
  if (ratio >= 0.7) return 'warn';
  return 'ok';
}

function buildCalculationResult(
  output: BackendOutput,
  panel: PanelState,
  wind: WindParams,
  loads: LoadParams,
): CalculationResult {
  const all = output.all_pieces_results ?? {};
  const pieces: Record<string, PieceResult> = {};

  for (const element of ELEMENT_ORDER) {
    const pieceId = `${element}`;
    const raw = all[pieceId] as
      | {
          max_ratio?: number;
          overall_status?: 'PASS' | 'FAIL';
          checks?: Record<string, BackendCheckResult>;
          diagram_M?: number[];
          diagram_V?: number[];
          diagram_dz?: number[];
        }
      | undefined;
    const sec = panel.sections[element];
    const ratio = raw?.max_ratio ?? 0;
    const status = statusFromBackend(
      raw?.overall_status ?? 'PASS',
      ratio,
    );
    const maxDefl = raw?.diagram_dz
      ? Math.max(...raw.diagram_dz.map((v) => Math.abs(v)))
      : 0;
    const maxM = raw?.diagram_M
      ? Math.max(...raw.diagram_M.map((v) => Math.abs(v)))
      : 0;
    const maxV = raw?.diagram_V
      ? Math.max(...raw.diagram_V.map((v) => Math.abs(v)))
      : 0;

    pieces[element] = {
      piece_id: element,
      piece_name: ELEMENT_LABEL_SHORT[element],
      ratio,
      status,
      max_moment_knm: Number(maxM.toFixed(2)),
      max_shear_kn: Number(maxV.toFixed(2)),
      deflection_mm: Number(maxDefl.toFixed(2)),
      deflection_limit_mm: Number(((panel.height * 1000) / 200).toFixed(1)),
      section: `${sec.b}×${sec.h} ${sec.material}${sec.isDouble ? ' (doble)' : ''}`,
    };
  }

  const worstRatio = Math.max(0, ...Object.values(pieces).map((p) => p.ratio ?? 0));
  const worstStatus: 'ok' | 'warn' | 'fail' =
    worstRatio >= 1.0 ? 'fail' : worstRatio >= 0.7 ? 'warn' : 'ok';

  const windTop = windAtHeight(wind, wind.buildingHeight);

  return {
    global_status: worstStatus,
    global_ratio: Number(worstRatio.toFixed(3)),
    pieces,
    all_pieces_results: pieces,
    summary: {
      total_elements: ELEMENT_ORDER.length,
      ok: Object.values(pieces).filter((p) => p.status === 'ok').length,
      warn: Object.values(pieces).filter((p) => p.status === 'warn').length,
      fail: Object.values(pieces).filter((p) => p.status === 'fail').length,
      wind_zone: wind.zone,
      wind_terrain: wind.terrain,
      qe_kpa: Number(windTop.qe.toFixed(3)),
      ce: Number(windTop.ce.toFixed(2)),
      additional_dead_load_kgm2: loads.additionalDeadLoad,
      service_class: loads.serviceClass,
      deflection_limit: 'L/200',
      computed_at: Date.now(),
    },
    // Datos crudos del backend, por si la UI los quiere mostrar.
    backend: {
      wind_pressure_qe: output.wind_pressure_qe,
      wind_linear_load_pw: output.wind_linear_load_pw,
      max_moment: output.max_moment,
      max_shear: output.max_shear,
      max_axial: output.max_axial,
      max_deflection_inst: output.max_deflection_inst,
      max_deflection_fin: output.max_deflection_fin,
      overall_status: output.overall_status,
      diagram_y: output.diagram_y,
      diagram_M: output.diagram_M,
      diagram_V: output.diagram_V,
      diagram_defl: output.diagram_defl,
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Fetch con timeout
// ─────────────────────────────────────────────────────────────────────────────

async function fetchWithTimeout(
  input: RequestInfo,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// API pública
// ─────────────────────────────────────────────────────────────────────────────

export interface SolveInput {
  panel: PanelState;
  wind: WindParams;
  loads: LoadParams;
}

export interface SolveOutput {
  result: CalculationResult;
  /** `true` si vino del backend real, `false` si cayó al mock. */
  fromBackend: boolean;
  /** URL efectiva del backend. */
  endpoint: string;
}

/**
 * Resuelve el panel. Intenta el backend real; si no está disponible
 * (o `FALLBACK_TO_MOCK = false`) y `FALLBACK_TO_MOCK` está activo, usa
 * el mock. Lanza `SolverError` si ni siquiera el mock puede correr.
 */
export async function solveFacade(input: SolveInput): Promise<SolveOutput> {
  const endpoint = `${SOLVER_BASE_URL}/calculate`;
  const backendInput = buildBackendInput(input.panel, input.wind, input.loads);

  try {
    const response = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(backendInput),
      },
      FETCH_TIMEOUT_MS,
    );

    if (!response.ok) {
      // Intentamos extraer el `detail` que devuelve FastAPI en errores.
      let detail: string | undefined;
      try {
        const errBody = (await response.json()) as { detail?: string };
        detail = errBody.detail;
      } catch {
        /* cuerpo no JSON */
      }
      throw new SolverError(
        `El backend devolvió ${response.status}`,
        'http',
        { status: response.status, detail },
      );
    }

    const body = (await response.json()) as BackendOutput;
    return {
      result: buildCalculationResult(body, input.panel, input.wind, input.loads),
      fromBackend: true,
      endpoint,
    };
  } catch (err) {
    const isNetwork =
      err instanceof TypeError ||
      (err instanceof DOMException && err.name === 'AbortError') ||
      (err instanceof SolverError && err.kind === 'network');

    if (FALLBACK_TO_MOCK && isNetwork) {
      const mock = runMockSolver({
        panel: input.panel,
        wind: input.wind,
        loads: input.loads,
        seed: Date.now() % 100000,
      });
      return {
        result: mock.result,
        fromBackend: false,
        endpoint,
      };
    }

    if (err instanceof SolverError) throw err;
    throw new SolverError(
      err instanceof Error ? err.message : 'Error desconocido',
      'network',
    );
  }
}

/**
 * Health check. Útil para mostrar un banner "backend no disponible"
 * en la UI. Nunca lanza — devuelve `{ ok: false, ... }` si falla.
 */
export async function checkBackendHealth(): Promise<{
  ok: boolean;
  url: string;
  detail?: string;
}> {
  const url = `${SOLVER_BASE_URL}/health`;
  try {
    const response = await fetchWithTimeout(
      url,
      { method: 'GET' },
      3_000,
    );
    if (!response.ok) {
      return { ok: false, url, detail: `HTTP ${response.status}` };
    }
    return { ok: true, url };
  } catch (err) {
    return {
      ok: false,
      url,
      detail: err instanceof Error ? err.message : 'Error desconocido',
    };
  }
}
