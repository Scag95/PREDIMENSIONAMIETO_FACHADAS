/**
 * PanelSection — dimensiones del panel + altura máxima del edificio.
 *
 * Es la primera sección del sidebar del editor: ancho, alto y modulado.
 * Lee y escribe contra el `draft` del `usePanelDraft`. La altura del edificio
 * vive en el estado de viento (no en el panel) y se pasa por props para no
 * mezclar responsabilidades.
 */

import { Field, NumberInput } from '../../ui';
import { SectionHeader } from '../SectionHeader';
import type { UsePanelDraft } from '../../../hooks/usePanelDraft';

export interface PanelSectionProps {
  panel: UsePanelDraft;
  buildingHeight: number;
  onBuildingHeightChange: (value: number) => void;
  errorByField?: Partial<Record<string, string>>;
}

export function PanelSection({
  panel,
  buildingHeight,
  onBuildingHeightChange,
  errorByField = {},
}: PanelSectionProps) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <SectionHeader title="Panel" hint="Dimensiones reales" />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.75rem',
        }}
      >
        <Field label="Ancho" hint="Entre 1 y 20 m" error={errorByField['panel.width']}>
          {(id) => (
            <NumberInput
              id={id}
              value={panel.draft.width}
              onChange={panel.setWidth}
              min={1}
              max={20}
              step={0.1}
              unit="m"
              error={errorByField['panel.width']}
            />
          )}
        </Field>

        <Field label="Alto" hint="Entre 1 y 6 m" error={errorByField['panel.height']}>
          {(id) => (
            <NumberInput
              id={id}
              value={panel.draft.height}
              onChange={panel.setHeight}
              min={1}
              max={6}
              step={0.1}
              unit="m"
              error={errorByField['panel.height']}
            />
          )}
        </Field>
      </div>

      <Field
        label="Separación máxima entre montantes"
        hint="Habitual entre 30 y 90 cm"
        error={errorByField['panel.maxSpacing']}
      >
        {(id) => (
          <NumberInput
            id={id}
            value={panel.draft.maxSpacing}
            onChange={panel.setMaxSpacing}
            min={0.3}
            max={0.9}
            step={0.05}
            unit="m"
            error={errorByField['panel.maxSpacing']}
          />
        )}
      </Field>

      <Field
        label="Altura máxima del edificio"
        hint="Se usa para calcular la presión del viento"
      >
        {(id) => (
          <NumberInput
            id={id}
            value={buildingHeight}
            onChange={onBuildingHeightChange}
            min={2}
            max={60}
            step={0.5}
            unit="m"
          />
        )}
      </Field>
    </section>
  );
}
