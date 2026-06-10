/**
 * OpeningsSection — gestiona los huecos del panel (ventanas y puertas).
 *
 * Reglas del proyecto:
 *  - Máximo 2 huecos (acuerdo con el usuario; el botón "Añadir" se deshabilita).
 *  - Una puerta tiene `y` fijado a 0 (el reducer ya lo impone como invariante).
 *  - Las dimensiones se editan en metros con dos decimales.
 *
 * UX:
 *  - Lista compacta arriba. Cada hueco abre/cierra su propio formulario inline
 *    al hacer click en la fila.
 *  - El icono y el color identifican el tipo (verde ventana / madera puerta).
 *  - El botón "Eliminar" vive dentro del formulario expandido, no en la fila,
 *    para evitar borrados accidentales.
 */

import { useState } from 'react';
import { DoorOpen, Square, Trash2 } from 'lucide-react';

import { Button, Field, NumberInput } from '../../ui';
import { SectionHeader } from '../SectionHeader';
import type { Opening, OpeningType } from '../../../types';
import type { UsePanelDraft } from '../../../hooks/usePanelDraft';

const MAX_OPENINGS = 2;

const TYPE_LABEL: Record<OpeningType, string> = {
  ventana: 'Ventana',
  puerta: 'Puerta',
};

export interface OpeningsSectionProps {
  panel: UsePanelDraft;
  errorByField?: Partial<Record<string, string>>;
}

export function OpeningsSection({ panel, errorByField = {} }: OpeningsSectionProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const atLimit = panel.openingCount >= MAX_OPENINGS;

  function handleAdd(type: OpeningType) {
    if (atLimit) return;
    panel.addOpening(type);
    // El nuevo hueco recibe el id `op-${counter}` — para abrirlo, esperamos al
    // siguiente render y leemos el último de la lista.
    queueMicrotask(() => {
      const last = panel.draft.openings[panel.draft.openings.length - 1];
      if (last) setOpenId(last.id);
    });
  }

  function handleRemove(id: string) {
    panel.removeOpening(id);
    if (openId === id) setOpenId(null);
  }

  function toggle(id: string) {
    setOpenId(openId === id ? null : id);
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <SectionHeader title="Huecos" hint={`${panel.openingCount} / ${MAX_OPENINGS}`} />

      {panel.draft.openings.length === 0 ? (
        <p
          style={{
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
            fontStyle: 'italic',
            padding: '0.75rem',
            background: '#fafaf6',
            border: '1px dashed var(--border-card)',
            borderRadius: 8,
            textAlign: 'center',
          }}
        >
          Aún no hay huecos. Añade una ventana o una puerta.
        </p>
      ) : (
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 6, listStyle: 'none' }}>
          {panel.draft.openings.map((op, index) => (
            <OpeningRow
              key={op.id}
              opening={op}
              index={index}
              isOpen={openId === op.id}
              onToggle={() => toggle(op.id)}
              onChangeField={(field, value) => panel.setOpeningField(op.id, field, value)}
              onRemove={() => handleRemove(op.id)}
              error={errorByField[`opening.${op.id}`]}
            />
          ))}
        </ul>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <Button
          variant="primary"
          size="sm"
          onClick={() => handleAdd('ventana')}
          disabled={atLimit}
          leftIcon={<Square size={14} />}
        >
          Ventana
        </Button>
        <Button
          variant="wood"
          size="sm"
          onClick={() => handleAdd('puerta')}
          disabled={atLimit}
          leftIcon={<DoorOpen size={14} />}
        >
          Puerta
        </Button>
      </div>

      {atLimit && (
        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Has alcanzado el máximo de {MAX_OPENINGS} huecos por panel.
        </p>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Subcomponentes
// ─────────────────────────────────────────────────────────────────────────────

interface OpeningRowProps {
  opening: Opening;
  index: number;
  isOpen: boolean;
  onToggle: () => void;
  onChangeField: (field: 'x' | 'y' | 'w' | 'h', value: number) => void;
  onRemove: () => void;
  error?: string;
}

function OpeningRow({
  opening,
  index,
  isOpen,
  onToggle,
  onChangeField,
  onRemove,
  error,
}: OpeningRowProps) {
  const isPuerta = opening.type === 'puerta';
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
          gridTemplateColumns: '32px 1fr auto',
          alignItems: 'center',
          gap: 10,
          padding: '0.6rem 0.75rem',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          font: 'inherit',
          color: 'inherit',
        }}
      >
        <span
          aria-hidden
          style={{
            width: 32,
            height: 32,
            borderRadius: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isPuerta ? 'rgba(223, 156, 44, 0.12)' : 'var(--primary-glow)',
            color: isPuerta ? '#a16207' : 'var(--primary)',
          }}
        >
          {isPuerta ? <DoorOpen size={16} /> : <Square size={16} />}
        </span>
        <span style={{ minWidth: 0 }}>
          <span
            style={{
              display: 'block',
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            {TYPE_LABEL[opening.type]} {index + 1}
          </span>
          <span
            style={{
              display: 'block',
              fontSize: '0.72rem',
              color: 'var(--text-muted)',
              fontVariantNumeric: 'tabular-nums',
              marginTop: 2,
            }}
          >
            {opening.w.toFixed(2)} × {opening.h.toFixed(2)} m · X={opening.x.toFixed(2)} m
          </span>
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <Field label="Ancho">
              {(id) => (
                <NumberInput
                  id={id}
                  value={opening.w}
                  onChange={(v) => onChangeField('w', v)}
                  min={0.3}
                  max={4}
                  step={0.05}
                  unit="m"
                />
              )}
            </Field>
            <Field label="Alto">
              {(id) => (
                <NumberInput
                  id={id}
                  value={opening.h}
                  onChange={(v) => onChangeField('h', v)}
                  min={0.5}
                  max={3}
                  step={0.05}
                  unit="m"
                />
              )}
            </Field>
            <Field label="Posición X">
              {(id) => (
                <NumberInput
                  id={id}
                  value={opening.x}
                  onChange={(v) => onChangeField('x', v)}
                  min={0}
                  max={20}
                  step={0.05}
                  unit="m"
                />
              )}
            </Field>
            <Field
              label="Posición Y"
              hint={isPuerta ? 'Fijo en 0 m' : 'Antepecho'}
              locked={isPuerta}
            >
              {(id) => (
                <NumberInput
                  id={id}
                  value={opening.y}
                  onChange={(v) => onChangeField('y', v)}
                  min={0}
                  max={4}
                  step={0.05}
                  unit="m"
                  locked={isPuerta}
                />
              )}
            </Field>
          </div>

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

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="danger"
              size="sm"
              onClick={onRemove}
              leftIcon={<Trash2 size={14} />}
            >
              Eliminar hueco
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
