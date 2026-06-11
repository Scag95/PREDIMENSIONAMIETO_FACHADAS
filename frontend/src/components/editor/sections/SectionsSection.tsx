/**
 * SectionsSection — asigna sección (b×h + material + doble) a cada elemento.
 *
 * Cada elemento estructural del panel (durmiente, testero, jamba, dintel,
 * alfeizar, montante largo, montante corto) tiene su propio bloque
 * desplegable. El usuario elige una escuadría del catálogo o introduce
 * dimensiones a mano, y selecciona el material entre las clases soportadas.
 *
 * La sección por defecto es **C22 · 45×145 mm** (acuerdo con el usuario).
 */

import { useState } from 'react';
import { Boxes } from 'lucide-react';

import { Checkbox, Field, NumberInput, Select } from '../../ui';
import { SectionHeader } from '../SectionHeader';
import {
  ELEMENT_LABEL,
  ELEMENT_ORDER,
  WOOD_MATERIALS,
  presetsFor,
  sectionFullLabel,
} from '../../../lib/sections';
import type { SectionConfig, SectionElement, WoodMaterial } from '../../../types';
import type { UsePanelDraft } from '../../../hooks/usePanelDraft';

export interface SectionsSectionProps {
  panel: UsePanelDraft;
  errorByField?: Partial<Record<string, string>>;
}

export function SectionsSection({ panel, errorByField = {} }: SectionsSectionProps) {
  const [openElement, setOpenElement] = useState<SectionElement | null>('durmiente');

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <SectionHeader title="Secciones de madera" hint="C22 por defecto" />

      <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, listStyle: 'none' }}>
        {ELEMENT_ORDER.map((element) => (
          <ElementRow
            key={element}
            element={element}
            section={panel.draft.sections[element]}
            isOpen={openElement === element}
            onToggle={() =>
              setOpenElement(openElement === element ? null : element)
            }
            onPatch={(patch) => panel.setSection(element, patch)}
            error={errorByField[`section.${element}`]}
          />
        ))}
      </ul>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Subcomponentes
// ─────────────────────────────────────────────────────────────────────────────

interface ElementRowProps {
  element: SectionElement;
  section: SectionConfig;
  isOpen: boolean;
  onToggle: () => void;
  onPatch: (patch: Partial<SectionConfig>) => void;
  error?: string;
}

function ElementRow({
  element,
  section,
  isOpen,
  onToggle,
  onPatch,
  error,
}: ElementRowProps) {
  const presets = presetsFor(element);

  function handlePreset(label: string) {
    if (label === '') return; // sentinel "Personalizada"
    const preset = presets.find((p) => p.label === label);
    if (!preset) return;
    onPatch({
      b: preset.b,
      h: preset.h,
      isDouble: preset.isDouble ?? false,
    });
  }

  // Match estructural (b, h, isDouble) → la etiqueta puede incluir
  // el sufijo "doble" y no coincidiría con un string equality.
  const currentPreset = presets.find(
    (p) =>
      p.b === section.b &&
      p.h === section.h &&
      Boolean(p.isDouble) === Boolean(section.isDouble),
  );
  const hasPresetMatch = Boolean(currentPreset);
  const currentPresetLabel = currentPreset?.label ?? '';

  return (
    <li
      style={{
        background: 'var(--bg-card)',
        border: `1px solid ${isOpen ? 'var(--primary)' : 'var(--border-card)'}`,
        borderRadius: 10,
        boxShadow: isOpen ? '0 0 0 3px var(--primary-glow)' : 'none',
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        style={{
          width: '100%',
          display: 'grid',
          gridTemplateColumns: '24px 1fr auto auto',
          alignItems: 'center',
          gap: 10,
          padding: '0.55rem 0.75rem',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          font: 'inherit',
          color: 'inherit',
        }}
      >
        <Boxes size={16} style={{ color: 'var(--secondary)' }} aria-hidden />
        <span
          style={{
            fontSize: '0.82rem',
            fontWeight: 600,
            color: 'var(--text-primary)',
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {ELEMENT_LABEL[element]}
        </span>
        <span
          style={{
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
            fontVariantNumeric: 'tabular-nums',
            fontWeight: 500,
          }}
        >
          {sectionFullLabel(section)}
        </span>
        <span
          aria-hidden
          style={{
            color: 'var(--text-muted)',
            fontSize: '0.7rem',
            fontWeight: 600,
            letterSpacing: 1,
          }}
        >
          {isOpen ? '▴' : '▾'}
        </span>
      </button>

      {isOpen && (
        <div
          style={{
            padding: '0.75rem 0.75rem 0.85rem',
            borderTop: '1px solid var(--border-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <Field label="Catálogo" hint="Escuadrías habituales">
            {(id) => (
              <Select
                id={id}
                value={hasPresetMatch ? currentPresetLabel : ''}
                onChange={(e) => handlePreset(e.target.value)}
                options={[
                  { value: '', label: 'Personalizada' },
                  ...presets.map((p) => ({ value: p.label, label: p.label })),
                ]}
              />
            )}
          </Field>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <Field label="Ancho b">
              {(id) => (
                <NumberInput
                  id={id}
                  value={section.b}
                  onChange={(v) => onPatch({ b: v })}
                  min={20}
                  max={300}
                  step={5}
                  unit="mm"
                />
              )}
            </Field>
            <Field label="Canto h">
              {(id) => (
                <NumberInput
                  id={id}
                  value={section.h}
                  onChange={(v) => onPatch({ h: v })}
                  min={50}
                  max={400}
                  step={5}
                  unit="mm"
                />
              )}
            </Field>
          </div>

          <Field label="Material" hint="C22 por defecto">
            {(id) => (
              <Select
                id={id}
                value={section.material}
                onChange={(e) => onPatch({ material: e.target.value as WoodMaterial })}
                options={WOOD_MATERIALS.map((m) => ({ value: m, label: m }))}
              />
            )}
          </Field>

          <Checkbox
            checked={section.isDouble ?? false}
            onChange={(e) => onPatch({ isDouble: e.target.checked })}
            label="Pieza doble"
            hint="Solidariza dos escuadrías de la misma sección"
          />

          {error && (
            <p
              style={{
                fontSize: '0.75rem',
                color: 'var(--danger)',
                background: 'var(--danger-glow)',
                padding: '0.4rem 0.6rem',
                borderRadius: 6,
                border: '1px solid rgba(190, 18, 60, 0.18)',
              }}
              role="alert"
            >
              {error}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
