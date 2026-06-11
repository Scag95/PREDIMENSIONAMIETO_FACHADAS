/**
 * Tipos centralizados del Predimensionador de Fachadas LignumTech.
 *
 * Reglas:
 * - Todas las longitudes geométricas en METROS (m).
 * - Las dimensiones de sección (b, h) en MILÍMETROS (mm).
 * - Coordenada origen: esquina inferior izquierda del panel (x→derecha, y→arriba).
 * - Para puertas, `Opening.y` siempre vale 0.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Geometría primitiva
// ─────────────────────────────────────────────────────────────────────────────

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface Face3D {
  vertices: Point2D[];
  /** Z rotada para el algoritmo del pintor (orden de pintado). */
  z_rot: number;
  /** Multiplicador de brillo (1.0 = base, >1 más claro, <1 más oscuro). */
  shading: number;
  type: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom';
}

// ─────────────────────────────────────────────────────────────────────────────
// Huecos (ventanas / puertas)
// ─────────────────────────────────────────────────────────────────────────────

export type OpeningType = 'ventana' | 'puerta';

export interface Opening {
  id: string;
  type: OpeningType;
  /** POS.X de la esquina inferior izquierda del hueco, en metros. */
  x: number;
  /** POS.Y de la esquina inferior izquierda. En puertas siempre vale 0. */
  y: number;
  /** Ancho del hueco en metros. */
  w: number;
  /** Alto del hueco en metros. */
  h: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Secciones de madera
// ─────────────────────────────────────────────────────────────────────────────

/** Clases resistentes soportadas (madera aserrada + laminada encolada). */
export type WoodMaterial = 'C18' | 'C22' | 'C24' | 'C30' | 'GL24h' | 'GL28h';

export interface SectionConfig {
  /** Ancho de la sección en mm. */
  b: number;
  /** Canto de la sección en mm. */
  h: number;
  material: WoodMaterial;
  /** Si la pieza es doblada (2 escuadrías solidarizadas). */
  isDouble?: boolean;
}

/** Cada uno de los elementos estructurales del panel y su sección asignada. */
export interface Sections {
  durmiente: SectionConfig;
  testero: SectionConfig;
  /** Montante de hueco. */
  jamba: SectionConfig;
  dintel: SectionConfig;
  alfeizar: SectionConfig;
  /** Montante largo (de durmiente a testero). */
  largo: SectionConfig;
  /** Montante corto (sobre dintel o bajo alfeizar). */
  corto: SectionConfig;
}

export type SectionElement = keyof Sections;

// ─────────────────────────────────────────────────────────────────────────────
// Estado del panel
// ─────────────────────────────────────────────────────────────────────────────

export interface PanelState {
  /** Ancho del panel en metros. */
  width: number;
  /** Alto del panel en metros. */
  height: number;
  /** Separación máxima entre montantes (m) — típicamente 0.6 m (625 mm). */
  maxSpacing: number;
  /** Si true, los montantes se colocan desde la derecha; si false, desde la izquierda. */
  invertSpacing: boolean;
  openings: Opening[];
  sections: Sections;
}

// ─────────────────────────────────────────────────────────────────────────────
// Piezas resultantes del motor de framing
// ─────────────────────────────────────────────────────────────────────────────

export type PieceType =
  | 'durmiente'
  | 'testero'
  | 'jamba'
  | 'dintel'
  | 'alfeizar'
  | 'montante-largo'
  | 'montante-corto-inf'
  | 'montante-corto-sup'
  | 'borde';

export interface FramingPiece {
  id: string;
  type: PieceType;
  name: string;
  /** Coord X de la esquina inferior izquierda de la pieza (m). */
  x: number;
  /** Coord Y de la esquina inferior izquierda de la pieza (m). */
  y: number;
  /** Ancho de la pieza en el dibujo (m). */
  w: number;
  /** Alto/largo de la pieza (m). */
  h: number;
  /** Longitud de corte (m). */
  length: number;
  /** Sección b en mm. */
  sec_b: number;
  /** Sección h en mm. */
  sec_h: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cargas y normativa CTE
// ─────────────────────────────────────────────────────────────────────────────

/** Zona eólica del CTE — define la presión dinámica básica qb. */
export type WindZone = 'A' | 'B' | 'C';
export type TerrainCategory = 'I' | 'II' | 'III' | 'IV' | 'V';
/**
 * Zonas de presión en la fachada — definen el coeficiente de presión Cp.
 * Distintas de WindZone (que es la zona geográfica del CTE).
 *
 *   A : borde a barlovento (succión máxima) → |cp| = 1.20
 *   B : zona intermedia               → |cp| = 0.80
 *   C : zona central                  → |cp| = 0.50
 *   D : cara a barlovento (presión)   →  cp  = 0.70
 *
 * Para predimensionar trabajamos con magnitudes (lo que importa al panel
 * es la magnitud de la carga, no el signo).
 */
export type WindFacadeZone = 'A' | 'B' | 'C' | 'D';
/**
 * Período de retorno del viento. CTE DB-SE-AE define qb para T=50;
 * para otros valores se aplica el coeficiente c_r:
 *   T=50  → 1.00 (referencia)
 *   T=100 → 1.04
 *   T=200 → 1.08
 *   T=500 → 1.16
 */
export type ReturnPeriod = 50 | 100 | 200 | 500;
/** Clase de servicio del CTE — fija a 2 en esta app. */
export type ServiceClass = 1 | 2 | 3;

export interface WindParams {
  /** Zona eólica del CTE (A, B o C) — determina qb. */
  zone: WindZone;
  /** Grado de aspereza del entorno (I‥V) — determina ce. */
  terrain: TerrainCategory;
  /** Coeficiente de presión exterior — magnitud usada en cálculo. */
  cp: number;
  /** Zona de presión en fachada seleccionada (A/B/C/D). */
  facadeZone: WindFacadeZone;
  /** Período de retorno (50 ó 100 años). */
  returnPeriod: ReturnPeriod;
  /** Altura máxima del edificio en metros. */
  buildingHeight: number;
}

export interface LoadParams {
  /** Carga muerta adicional (kg/m²) — típico 62 kg/m². */
  additionalDeadLoad: number;
  /** Sobrecarga de uso horizontal (kN/m). */
  horizontalLiveLoad: number;
  serviceClass: ServiceClass;
}

// ─────────────────────────────────────────────────────────────────────────────
// Resultados del solver (forma flexible; el solver decide los detalles)
// ─────────────────────────────────────────────────────────────────────────────

/** Resultado por pieza (campos opcionales — depende del análisis devuelto). */
export interface PieceResult {
  piece_id: string;
  piece_name?: string;
  ratio?: number;
  status?: 'ok' | 'warn' | 'fail';
  y_vec?: number[];
  moment_vec?: number[];
  shear_vec?: number[];
  deflection_vec?: number[];
  // El backend puede añadir más campos; los consumimos cuando existan.
  [key: string]: unknown;
}

export interface CalculationResult {
  global_status?: 'ok' | 'warn' | 'fail';
  global_ratio?: number;
  pieces?: Record<string, PieceResult>;
  all_pieces_results?: Record<string, PieceResult>;
  [key: string]: unknown;
}
