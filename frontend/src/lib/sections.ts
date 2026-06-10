/**
 * Catálogo de secciones de madera + defaults para el predimensionador.
 *
 * Material por defecto: **C22** (madera aserrada) según acuerdo con el usuario.
 * Escuadrías comerciales habituales en sistemas de entramado ligero
 * (Plataforma / Balloon): 45×95, 45×120, 45×145, 45×170, 45×195, 60×120, 60×140,
 * 70×140, 70×145, 90×140, 90×195, 120×120…
 *
 * Las dimensiones (b, h) son en milímetros.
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
  /** Etiqueta canónica: "45×95". */
  label: string;
  b: number;
  h: number;
}

/** Escuadrías habituales para montantes (verticales). */
export const STUD_PRESETS: readonly SectionPreset[] = [
  { label: '45×95', b: 45, h: 95 },
  { label: '45×120', b: 45, h: 120 },
  { label: '45×145', b: 45, h: 145 },
  { label: '45×170', b: 45, h: 170 },
  { label: '45×195', b: 45, h: 195 },
  { label: '60×120', b: 60, h: 120 },
  { label: '60×140', b: 60, h: 140 },
  { label: '70×140', b: 70, h: 140 },
  { label: '70×145', b: 70, h: 145 },
  { label: '90×140', b: 90, h: 140 },
  { label: '90×195', b: 90, h: 195 },
] as const;

/** Escuadrías habituales para durmientes / testeros / dinteles (horizontales). */
export const BEAM_PRESETS: readonly SectionPreset[] = [
  { label: '45×120', b: 45, h: 120 },
  { label: '45×145', b: 45, h: 145 },
  { label: '45×195', b: 45, h: 195 },
  { label: '60×140', b: 60, h: 140 },
  { label: '70×145', b: 70, h: 145 },
  { label: '90×140', b: 90, h: 140 },
  { label: '90×195', b: 90, h: 195 },
  { label: '120×120', b: 120, h: 120 },
  { label: '120×140', b: 120, h: 140 },
] as const;

/** Devuelve los presets aplicables a un elemento estructural concreto. */
export function presetsFor(element: SectionElement): readonly SectionPreset[] {
  switch (element) {
    case 'durmiente':
    case 'testero':
    case 'dintel':
    case 'alfeizar':
      return BEAM_PRESETS;
    case 'jamba':
    case 'largo':
    case 'corto':
      return STUD_PRESETS;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Defaults por elemento
// ─────────────────────────────────────────────────────────────────────────────

/** Sección por defecto para un elemento dado (C22, 45×145). */
export function defaultSection(_element: SectionElement): SectionConfig {
  return {
    b: 45,
    h: 145,
    material: DEFAULT_MATERIAL,
    isDouble: false,
  };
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
// Búsqueda
// ─────────────────────────────────────────────────────────────────────────────

/** Encuentra el preset con `b` y `h` exactos en cualquier catálogo. */
export function findPreset(b: number, h: number): SectionPreset | undefined {
  const all: SectionPreset[] = [...STUD_PRESETS, ...BEAM_PRESETS];
  return all.find((p) => p.b === b && p.h === h);
}

/** "45×145" para una sección dada. */
export function sectionLabel(section: SectionConfig): string {
  return `${section.b}×${section.h}`;
}

/** "45×145 · C22 (doble)" — etiqueta con material y modificadores. */
export function sectionFullLabel(section: SectionConfig): string {
  const base = `${sectionLabel(section)} · ${section.material}`;
  return section.isDouble ? `${base} (doble)` : base;
}
