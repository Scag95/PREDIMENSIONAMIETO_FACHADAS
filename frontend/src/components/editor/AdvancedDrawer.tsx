/**
 * AdvancedDrawer — cajón inferior que aparece bajo la topbar.
 *
 * Aloja la información técnica del proyecto organizada en dos pestañas:
 *   - **Material**: tabla de propiedades EN 338 de los 4 materiales
 *     más comunes (C18, C22, C24, GL24h) con sus valores de resistencia,
 *     rigidez y densidad. Útil cuando el usuario quiere entender por qué
 *     el predimensionado da un ratio concreto.
 *   - **Viento**: desglose completo del cálculo de viento con la fórmula
 *     `qe = qb · c_r · ce · cp`, tabla altitud × zona de fachada y
 *     notas con la referencia normativa.
 *
 * El cajón NO es un modal: ocupa altura dentro del flujo de la página
 * (debajo de la topbar) y desplaza el contenido. Se anima con un height
 * de 0 → auto.
 *
 * Estado controlado: el padre decide si está abierto o no y qué pestaña
 * está activa. La persistencia de UI (abierto/cerrado + tab activa) la
 * gestiona el padre con localStorage — el drawer es tonto.
 */

import { useMemo, useRef, useState } from 'react';
import { X, Trees, Wind } from 'lucide-react';

import { Button } from '../ui';
import {
  MATERIAL_KIND,
  MATERIAL_KIND_LABEL,
  PROPERTY_ROWS,
  type PropertyRow,
  VISIBLE_MATERIALS,
  WOOD_PROPERTIES,
  getPropertyValue,
} from '../../lib/materials';
import type { WoodMaterial } from '../../types';
import { AdvancedWindPanel } from './sections/AdvancedWindPanel';
import type {
  ReturnPeriod,
  TerrainCategory,
  WindFacadeZone,
  WindZone,
} from '../../types';

export type AdvancedTab = 'material' | 'wind';

export interface AdvancedDrawerProps {
  open: boolean;
  activeTab: AdvancedTab;
  onActiveTabChange: (tab: AdvancedTab) => void;
  onClose: () => void;
  /** Material actualmente seleccionado (para resaltarlo). */
  currentMaterial: WoodMaterial;
  /** Datos de viento para el panel de la derecha. */
  wind: {
    zone: WindZone;
    terrain: TerrainCategory;
    facadeZone: WindFacadeZone;
    returnPeriod: ReturnPeriod;
    buildingHeight: number;
  };
  /** Callbacks opcionales para hacer interactivos los selectores del panel de viento. */
  onWindZoneChange?: (zone: WindZone) => void;
  onWindTerrainChange?: (terrain: TerrainCategory) => void;
  onWindFacadeZoneChange?: (facadeZone: WindFacadeZone) => void;
  onWindReturnPeriodChange?: (period: ReturnPeriod) => void;
}

const TABS: ReadonlyArray<{ id: AdvancedTab; label: string; icon: React.ReactNode }> = [
  { id: 'material', label: 'Material', icon: <Trees size={13} /> },
  { id: 'wind', label: 'Viento', icon: <Wind size={13} /> },
];

const GROUP_LABEL: Record<'resistance' | 'stiffness' | 'density', string> = {
  resistance: 'Resistencia característica (N/mm²)',
  stiffness: 'Rigidez elástica (kN/mm²)',
  density: 'Densidad (kg/m³)',
};

const GROUP_REF: Record<'resistance' | 'stiffness' | 'density', string> = {
  resistance: 'EN 338:2016, art. 5 / UNE-EN 14080',
  stiffness: 'EN 338:2016, tabla 1-2',
  density: 'EN 338:2016, art. 5.4',
};

export function AdvancedDrawer({
  open,
  activeTab,
  onActiveTabChange,
  onClose,
  currentMaterial,
  wind,
  onWindZoneChange,
  onWindTerrainChange,
  onWindFacadeZoneChange,
  onWindReturnPeriodChange,
}: AdvancedDrawerProps) {
  // Para la animación de altura, medimos el contenido en píxeles
  // (CSS no permite animar height: auto de forma fluida).
  const innerRef = useRef<HTMLDivElement>(null);
  const [measuredHeight, setMeasuredHeight] = useState<number>(0);

  // Cuando el cajón está cerrado, sigue en el DOM con altura 0 para
  // animar con un transition. La altura objetivo la medimos al abrir.
  const liveHeight = open && innerRef.current
    ? innerRef.current.scrollHeight
    : measuredHeight;

  // Al cambiar de pestaña con el cajón abierto, hay que re-medir
  // (el contenido es más alto o más bajo).
  const [innerKey, setInnerKey] = useState(0);
  const handleTabClick = (tab: AdvancedTab) => {
    onActiveTabChange(tab);
    if (open) {
      // forzar re-medición en el siguiente frame
      requestAnimationFrame(() => setInnerKey((k) => k + 1));
    }
  };

  return (
    <div
      data-open={open}
      style={{
        height: open ? liveHeight : 0,
        overflow: 'hidden',
        background: 'var(--bg-card)',
        borderBottom: open
          ? '1px solid var(--border-card)'
          : '1px solid transparent',
        boxShadow: open ? 'var(--shadow-sm)' : 'none',
        transition: 'height 0.22s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.15s ease',
        flexShrink: 0,
        minHeight: 0,
      }}
      aria-hidden={!open}
    >
      <div
        ref={(el) => {
          innerRef.current = el;
          if (el && open) {
            const h = el.scrollHeight;
            if (h !== measuredHeight) setMeasuredHeight(h);
          }
        }}
        style={{ padding: open ? '0' : 0 }}
      >
        <div
          // Al cambiar de pestaña re-medimos; al abrir re-medimos también
          key={innerKey}
          ref={(el) => {
            if (el) {
              // programar medición tras el commit
              requestAnimationFrame(() => {
                if (innerRef.current) {
                  const h = innerRef.current.scrollHeight;
                  if (h !== measuredHeight) setMeasuredHeight(h);
                }
              });
            }
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.5rem 1.25rem 0',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span
                style={{
                  fontSize: 10,
                  letterSpacing: 1.2,
                  fontWeight: 700,
                  color: 'var(--secondary)',
                  textTransform: 'uppercase',
                }}
              >
                Opciones avanzadas
              </span>
              <div
                role="tablist"
                aria-label="Secciones de opciones avanzadas"
                style={{
                  display: 'inline-flex',
                  gap: 2,
                  padding: 3,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border-card)',
                  borderRadius: 8,
                }}
              >
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    type="button"
                    aria-selected={activeTab === t.id}
                    onClick={() => handleTabClick(t.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '5px 10px',
                      fontSize: 12,
                      fontWeight: 500,
                      color: activeTab === t.id ? 'var(--primary)' : 'var(--text-secondary)',
                      background: activeTab === t.id ? 'var(--bg-card)' : 'transparent',
                      border: '1px solid',
                      borderColor: activeTab === t.id ? 'var(--border-card)' : 'transparent',
                      borderRadius: 5,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              aria-label="Cerrar opciones avanzadas"
              leftIcon={<X size={14} />}
            >
              Cerrar
            </Button>
          </div>

          <div
            role="tabpanel"
            style={{
              padding: '0.75rem 1.25rem 1rem',
              maxHeight: 'min(75vh, 720px)',
              overflowY: 'auto',
            }}
          >
            {activeTab === 'material' ? (
              <MaterialTab currentMaterial={currentMaterial} />
            ) : (
              <AdvancedWindPanel
                zone={wind.zone}
                terrain={wind.terrain}
                facadeZone={wind.facadeZone}
                returnPeriod={wind.returnPeriod}
                buildingHeight={wind.buildingHeight}
                onZoneChange={onWindZoneChange}
                onTerrainChange={onWindTerrainChange}
                onFacadeZoneChange={onWindFacadeZoneChange}
                onReturnPeriodChange={onWindReturnPeriodChange}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Pestaña de material
// ─────────────────────────────────────────────────────────────────────────────

interface MaterialTabProps {
  currentMaterial: WoodMaterial;
}

function MaterialTab({ currentMaterial }: MaterialTabProps) {
  const [selected, setSelected] = useState<WoodMaterial>(currentMaterial);
  const props = useMemo(() => WOOD_PROPERTIES[selected], [selected]);
  const kind = MATERIAL_KIND[selected];

  // Agrupar filas por categoría
  const groups = useMemo(() => {
    const g: Record<'resistance' | 'stiffness' | 'density', PropertyRow[]> = {
      resistance: [],
      stiffness: [],
      density: [],
    };
    for (const row of PROPERTY_ROWS) {
      g[row.group].push(row);
    }
    return g;
  }, []);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '200px 1fr',
        gap: 18,
        alignItems: 'start',
      }}
    >
      {/* Selector de material */}
      <div>
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: 'var(--text-muted)',
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            marginBottom: 8,
          }}
        >
          Clase resistente
        </div>
        <div
          role="radiogroup"
          aria-label="Clase resistente"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {VISIBLE_MATERIALS.map((m) => {
            const isActive = m === selected;
            const isCurrent = m === currentMaterial;
            const mKind = MATERIAL_KIND[m];
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => setSelected(m)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  background: isActive
                    ? 'var(--primary-glow)'
                    : 'var(--bg-card)',
                  border: `1.5px solid ${
                    isActive ? 'var(--primary)' : 'var(--border-card)'
                  }`,
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: isActive ? 'var(--primary)' : 'var(--text-primary)',
                    }}
                  >
                    {m}
                  </span>
                  <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>
                    {mKind === 'glulam' ? 'GL' : 'Aserrada'} · f_m,k = {WOOD_PROPERTIES[m].fm_k} N/mm²
                  </span>
                </div>
                {isCurrent && (
                  <span
                    style={{
                      fontSize: 9,
                      fontWeight: 600,
                      color: 'var(--secondary)',
                      background: 'rgba(223, 156, 44, 0.12)',
                      border: '1px solid rgba(223, 156, 44, 0.32)',
                      padding: '1px 5px',
                      borderRadius: 3,
                      letterSpacing: 0.3,
                    }}
                  >
                    en uso
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div
          style={{
            fontSize: 10,
            color: 'var(--text-muted)',
            marginTop: 8,
            padding: '6px 8px',
            background: 'var(--surface-2)',
            borderRadius: 6,
            lineHeight: 1.4,
          }}
        >
          <strong style={{ color: 'var(--text-secondary)' }}>
            {MATERIAL_KIND_LABEL[kind]}
          </strong>
          <br />
          Cambia en el selector de "Secciones" del sidebar para usar otra clase.
        </div>
      </div>

      {/* Tabla de propiedades */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            background:
              'linear-gradient(135deg, var(--primary-glow) 0%, var(--bg-card) 100%)',
            border: '1.5px solid rgba(36, 64, 40, 0.20)',
            borderRadius: 8,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: 'var(--primary)',
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
              }}
            >
              {selected}
            </div>
            <div
              style={{
                fontSize: 11,
                color: 'var(--text-secondary)',
                marginTop: 1,
              }}
            >
              {MATERIAL_KIND_LABEL[kind]}
            </div>
          </div>
          <div
            style={{
              fontSize: 10,
              color: 'var(--text-muted)',
              textAlign: 'right',
            }}
          >
            Norma<br />
            <strong style={{ color: 'var(--text-secondary)' }}>
              {kind === 'glulam' ? 'EN 14080' : 'EN 338:2016'}
            </strong>
          </div>
        </div>

        {(['resistance', 'stiffness', 'density'] as const).map((g) => (
          <PropertyGroup
            key={g}
            group={g}
            rows={groups[g]}
            selected={selected}
            props={props}
          />
        ))}
      </div>
    </div>
  );
}

interface PropertyGroupProps {
  group: 'resistance' | 'stiffness' | 'density';
  rows: PropertyRow[];
  selected: WoodMaterial;
  props: typeof WOOD_PROPERTIES[WoodMaterial];
}

function PropertyGroup({ group, rows, selected }: PropertyGroupProps) {
  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: 6,
        }}
      >
        <h4
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: 'var(--primary)',
            textTransform: 'uppercase',
            letterSpacing: 0.6,
          }}
        >
          {GROUP_LABEL[group]}
        </h4>
        <span
          style={{
            fontSize: 9,
            color: 'var(--text-muted)',
            fontFamily: 'JetBrains Mono, ui-monospace, monospace',
          }}
        >
          {GROUP_REF[group]}
        </span>
      </div>
      <div
        style={{
          border: '1px solid var(--border-card)',
          borderRadius: 6,
          overflow: 'hidden',
          background: 'var(--bg-card)',
        }}
      >
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: 12,
          }}
        >
          <thead>
            <tr style={{ background: 'var(--surface-2)' }}>
              <Th>Propiedad</Th>
              <Th>Valor</Th>
              <Th>Unidad</Th>
              <Th>Aplicación</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const val = getPropertyValue(selected, row);
              return (
                <tr key={row.key}>
                  <Td>
                    <code
                      style={{
                        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                        fontSize: 11,
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                      }}
                    >
                      {row.label}
                    </code>
                  </Td>
                  <Td primary>
                    <code
                      style={{
                        fontFamily: 'JetBrains Mono, ui-monospace, monospace',
                        fontSize: 13,
                        color: 'var(--primary)',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {val}
                    </code>
                  </Td>
                  <Td muted>{row.unit}</Td>
                  <Td muted>
                    <span style={{ fontSize: 11, lineHeight: 1.4 }}>
                      {row.usage}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th
      style={{
        padding: '6px 10px',
        textAlign: 'left',
        fontWeight: 700,
        fontSize: 10,
        color: 'var(--text-muted)',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
        borderBottom: '1px solid var(--border-card)',
      }}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  primary,
  muted,
}: {
  children: React.ReactNode;
  primary?: boolean;
  muted?: boolean;
}) {
  return (
    <td
      style={{
        padding: '5px 10px',
        borderBottom: '1px solid var(--border-card)',
        color: primary
          ? 'var(--primary)'
          : muted
            ? 'var(--text-muted)'
            : 'var(--text-primary)',
      }}
    >
      {children}
    </td>
  );
}

export default AdvancedDrawer;
