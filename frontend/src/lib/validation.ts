/**
 * Validación de un panel: dimensiones, huecos y secciones.
 *
 * Misma lógica que la `validateOpenings` original en App.tsx (líneas 788-823),
 * pero devolviendo errores estructurados en lugar de un único string. Eso
 * permite a la UI subrayar el campo concreto que falla.
 */

import type { Opening, PanelState, Sections } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Tipos de errores
// ─────────────────────────────────────────────────────────────────────────────

export type ValidationField =
  | 'panel.width'
  | 'panel.height'
  | 'panel.maxSpacing'
  | `opening.${string}`
  | `section.${string}`;

export interface ValidationError {
  field: ValidationField;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: ValidationError[];
  /** Primer mensaje legible — útil para banners de error simples. */
  firstMessage: string | null;
}

const ok = (): ValidationResult => ({ ok: true, errors: [], firstMessage: null });
const fail = (errors: ValidationError[]): ValidationResult => ({
  ok: false,
  errors,
  firstMessage: errors[0]?.message ?? null,
});

// ─────────────────────────────────────────────────────────────────────────────
// Validaciones de panel
// ─────────────────────────────────────────────────────────────────────────────

/** El panel debe tener dimensiones positivas y razonables. */
export function validatePanelDimensions(
  width: number,
  height: number,
  maxSpacing: number,
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!Number.isFinite(width) || width <= 0) {
    errors.push({ field: 'panel.width', message: 'El ancho del panel debe ser mayor que 0.' });
  } else if (width > 20) {
    errors.push({ field: 'panel.width', message: 'El ancho del panel supera 20 m (máximo soportado).' });
  }

  if (!Number.isFinite(height) || height <= 0) {
    errors.push({ field: 'panel.height', message: 'El alto del panel debe ser mayor que 0.' });
  } else if (height > 6) {
    errors.push({ field: 'panel.height', message: 'El alto del panel supera 6 m (máximo soportado).' });
  }

  if (!Number.isFinite(maxSpacing) || maxSpacing <= 0) {
    errors.push({
      field: 'panel.maxSpacing',
      message: 'La separación máxima entre montantes debe ser mayor que 0.',
    });
  } else if (maxSpacing < 0.3 || maxSpacing > 0.9) {
    errors.push({
      field: 'panel.maxSpacing',
      message: 'La separación habitual está entre 30 cm y 90 cm.',
    });
  }

  return errors;
}

// ─────────────────────────────────────────────────────────────────────────────
// Validaciones de huecos
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Comprueba que un hueco encaja en el panel sin invadir durmiente, testero ni
 * los montantes de borde. Reproduce las reglas originales de `validateOpenings`.
 */
export function validateOpenings(
  width: number,
  height: number,
  openings: Opening[],
  sections: Sections,
): ValidationError[] {
  const errors: ValidationError[] = [];

  // Conversión mm → m
  const b_jamba = sections.jamba.b / 1000.0;
  const b_durmiente = sections.durmiente.b / 1000.0;
  const b_testero = sections.testero.b / 1000.0;

  for (let i = 0; i < openings.length; i++) {
    const op = openings[i];

    // 1) Bordes laterales
    if (op.x < b_jamba) {
      errors.push({
        field: `opening.${op.id}`,
        message: `El hueco ${i + 1} está demasiado cerca del borde izquierdo.`,
      });
      continue;
    }
    if (op.x + op.w > width - b_jamba) {
      errors.push({
        field: `opening.${op.id}`,
        message: `El hueco ${i + 1} supera el borde derecho del panel.`,
      });
      continue;
    }

    // 2) Antepecho mínimo para ventanas
    if (op.type === 'ventana' && op.y < b_durmiente) {
      errors.push({
        field: `opening.${op.id}`,
        message: `La ventana ${i + 1} debe tener un antepecho (POS.Y > ${b_durmiente.toFixed(2)} m).`,
      });
      continue;
    }

    // 3) Testero superior
    if (op.y + op.h > height - b_testero) {
      errors.push({
        field: `opening.${op.id}`,
        message: `El hueco ${i + 1} supera el borde superior (testero) del panel.`,
      });
      continue;
    }

    // 4) Solape con otros huecos
    for (let j = i + 1; j < openings.length; j++) {
      const op2 = openings[j];
      const overlapX = op.x < op2.x + op2.w && op.x + op.w > op2.x;
      const overlapY = op.y < op2.y + op2.h && op.y + op.h > op2.y;

      if (overlapX && overlapY) {
        errors.push({
          field: `opening.${op.id}`,
          message: `Los huecos ${i + 1} y ${j + 1} se están solapando.`,
        });
        break;
      }

      if (overlapY && Math.abs(op.x + op.w - op2.x) < 2 * b_jamba && op.x < op2.x) {
        errors.push({
          field: `opening.${op.id}`,
          message: `Los huecos ${i + 1} y ${j + 1} deben tener al menos un montante de separación.`,
        });
        break;
      }
    }
  }

  return errors;
}

// ─────────────────────────────────────────────────────────────────────────────
// Validaciones de secciones
// ─────────────────────────────────────────────────────────────────────────────

/** Cada sección tiene b > 0 y h > 0 (en mm) en rangos razonables. */
export function validateSections(sections: Sections): ValidationError[] {
  const errors: ValidationError[] = [];

  for (const [key, sec] of Object.entries(sections)) {
    if (!Number.isFinite(sec.b) || sec.b <= 0) {
      errors.push({
        field: `section.${key}`,
        message: `La sección "${key}" tiene un ancho (b) inválido.`,
      });
    }
    if (!Number.isFinite(sec.h) || sec.h <= 0) {
      errors.push({
        field: `section.${key}`,
        message: `La sección "${key}" tiene un canto (h) inválido.`,
      });
    }
    if (sec.b > 300 || sec.h > 400) {
      errors.push({
        field: `section.${key}`,
        message: `La sección "${key}" (${sec.b}×${sec.h} mm) excede los límites habituales.`,
      });
    }
  }

  return errors;
}

// ─────────────────────────────────────────────────────────────────────────────
// Validación global del panel
// ─────────────────────────────────────────────────────────────────────────────

/** Ejecuta todas las validaciones del panel y devuelve un resultado agregado. */
export function validatePanel(panel: PanelState): ValidationResult {
  const errors: ValidationError[] = [
    ...validatePanelDimensions(panel.width, panel.height, panel.maxSpacing),
    ...validateSections(panel.sections),
    ...validateOpenings(panel.width, panel.height, panel.openings, panel.sections),
  ];
  return errors.length === 0 ? ok() : fail(errors);
}

/**
 * Versión compatible con la firma original `validateOpenings(width, height, ops, secs)`
 * que devolvía `string | null`. Útil mientras App.tsx no se refactoriza.
 */
export function validateOpeningsLegacy(
  width: number,
  height: number,
  openings: Opening[],
  sections: Sections,
): string | null {
  const errors = validateOpenings(width, height, openings, sections);
  return errors.length === 0 ? null : errors[0].message;
}
