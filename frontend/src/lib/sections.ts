/**
 * Catálogo de secciones de madera + defaults para el predimensionador.
 *
 * Material por defecto: **C22** (madera aserrada) según acuerdo con el usuario.
 *
 * Catálogo cerrado de escuadrías acordado con el usuario (en mm):
 *   - 90×90
 *   - 90×140
 *   - 140×140
 *   - 180×140 doble (= 2 × 90×140 solidarizadas)
 *
 * Defaults por elemento:
 *   - **testero** → 140×140 mm (viga de borde superior, más cargada)
 *   - resto      → 90×140 mm (montantes, dintel, alfeizar, durmiente)
 *
 * Las dimensiones (`b`, `h`) son en milímetros.
 */

import type {
  SectionConfig,
  SectionElement,
  Sections,
  WoodMaterial,
} from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Materiales soportados (orden visible en selectores)
// ─────────────────────────────────────────────────────────────────────────────

export const WOOD_MATERIALS: readonly WoodMaterial[] = [
  'C18',
  'C22',
  'C24',
  'C30',
  'GL24h',
  'GL28h',
] as const;

/** Material por defecto cuando el usuario no especifica nada. */
export const DEFAULT_MATERIAL: WoodMaterial = 'C22';

// ─────────────────────────────────────────────────────────────────────────────
// Catálogo de escuadrías (mm)
// ─────────────────────────────────────────────────────────────────────────────

export interface SectionPreset {
  /** Etiqueta canónica: "90×140" o "180×140 doble". */
  label: string;
  b: number;
  h: number;
  /**
   * Si `true`, la pieza se ejecuta como **doble** (dos escuadrías solidarizadas).
   * Para las presets con `isDouble: true`, `b` es la escuadría individual;
   * el ancho efectivo es `b × 2` y la etiqueta lo refleja (p.ej. "180×140 doble").
   */
  isDouble?: boolean;
}

/**
 * Catálogo cerrado. Los cuatro valores son los únicos que el usuario puede
 * elegir desde el selector; cualquier otro valor numérico cuenta como
 * "Personalizada" y se introduce a mano en los inputs `b` / `h`.
 */
export const SECTION_PRESETS: readonly SectionPreset[] = [
  { label: '90×90',        b: 90,  h: 90  },
  { label: '90×140',       b: 90,  h: 140 },
  { label: '140×140',      b: 140, h: 140 },
  { label: '180×140 doble', b: 90,  h: 140, isDouble: true },
] as const;

/**
 * Catálogo disponible para un elemento estructural concreto.
 * En esta app todos los elementos comparten el mismo catálogo cerrado.
 */
export function presetsFor(_element: SectionElement): readonly SectionPreset[] {
  return SECTION_PRESETS;
}

// ─────────────────────────────────────────────────────────────────────────────
// Defaults por elemento
// ─────────────────────────────────────────────────────────────────────────────

/** Sección por defecto para un elemento dado (todas en C22). */
export function defaultSection(element: SectionElement): SectionConfig {
  if (element === 'testero') {
    return { b: 140, h: 140, material: DEFAULT_MATERIAL, isDouble: false };
  }
  return { b: 90, h: 140, material: DEFAULT_MATERIAL, isDouble: false };
}

/** Estructura completa de secciones por defecto para un panel nuevo. */
export function defaultSections(): Sections {
  return {
    durmiente: defaultSection('durmiente'),
    testero: defaultSection('testero'),
    jamba: defaultSection('jamba'),
    dintel: defaultSection('dintel'),
    alfeizar: defaultSection('alfeizar'),
    largo: defaultSection('largo'),
    corto: defaultSection('corto'),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Etiquetas en español de cada elemento (para UI)
// ─────────────────────────────────────────────────────────────────────────────

export const ELEMENT_LABEL: Record<SectionElement, string> = {
  durmiente: 'Durmiente',
  testero: 'Testero',
  jamba: 'Montante de hueco (Jamba)',
  dintel: 'Dintel',
  alfeizar: 'Alfeizar',
  largo: 'Montante largo',
  corto: 'Montante corto',
};

export const ELEMENT_LABEL_SHORT: Record<SectionElement, string> = {
  durmiente: 'Durmiente',
  testero: 'Testero',
  jamba: 'Jamba',
  dintel: 'Dintel',
  alfeizar: 'Alfeizar',
  largo: 'M. Largo',
  corto: 'M. Corto',
};

/** Orden recomendado para listar los elementos en la UI. */
export const ELEMENT_ORDER: readonly SectionElement[] = [
  'durmiente',
  'testero',
  'largo',
  'corto',
  'jamba',
  'dintel',
  'alfeizar',
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// Búsqueda y etiquetado
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Encuentra el preset con `b`, `h` e `isDouble` exactos.
 * Importante: el `b` del preset es la escuadría individual (90 para el doble),
 * no el ancho efectivo ya duplicado.
 */
export function findPreset(
  b: number,
  h: number,
  isDouble: boolean = false,
): SectionPreset | undefined {
  return SECTION_PRESETS.find(
    (p) => p.b === b && p.h === h && Boolean(p.isDouble) === isDouble,
  );
}

/**
 * "90×140" o "180×140" si la pieza es doble (se duplica el ancho).
 * Esta etiqueta coincide con la del catálogo, lo que permite
 * matchear `sectionLabel(section) === preset.label` cuando aplica.
 */
export function sectionLabel(section: SectionConfig): string {
  const b = section.isDouble ? section.b * 2 : section.b;
  return `${b}×${section.h}`;
}

/** "90×140 · C22" o "180×140 · C22 doble" si la pieza es doble. */
export function sectionFullLabel(section: SectionConfig): string {
  const base = `${sectionLabel(section)} · ${section.material}`;
  return section.isDouble ? `${base} doble` : base;
}
