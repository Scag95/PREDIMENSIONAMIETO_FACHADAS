# Refactor de `App.tsx` — Predimensionador de Fachadas

Propuesta para dividir el monolítico `frontend/src/App.tsx` (3.585 líneas) en una arquitectura **feature-based**, mantenible y testeable, alineada con la nueva UI aprobada (wireframe v2 + opción A v3 hi-fi).

> **Stack actual:** React 19 + Vite + TypeScript + Tailwind (detectado en `package.json` y `tsconfig.json`).
> **Objetivo:** ningún archivo > 250 líneas; `App.tsx` final < 100 líneas como router de tabs.

---

## 1. Situación actual

- `App.tsx` = 3.585 líneas, 8+ interfaces TypeScript desperdigadas, lógica de solver, viento CTE, framing 3D, render SVG, render Three.js y estado todo mezclado.
- Las funciones puras (CTE viento, validación de huecos, framing, catálogo de secciones) viven dentro del componente sin posibilidad de testearlas aisladas.
- El UI se reescribe en cada zona; no hay primitivos reutilizables (`Button`, `Field`, `NumberInput`, `StatusPill`).
- El nuevo diseño exige componentes diferenciados (Topbar, EditorPanel, CanvasArea, ResultsView, catalog) que el archivo actual no puede sostener.

---

## 2. Estructura propuesta

```
frontend/src/
├── main.tsx
├── App.tsx                    ← solo compone vistas y tabs (~80 líneas)
├── index.css                  ← design tokens (ya existe)
│
├── lib/                       ← funciones puras, sin React, testeables
│   ├── wind.ts                ← CTE: qb, ce, qe, aspereza I-V
│   ├── geometry.ts            ← 3D: Point3D, Face3D, transform
│   ├── framing.ts             ← generar durmiente/testero/jamba/dintel…
│   ├── validation.ts          ← validar huecos y secciones
│   ├── sections.ts            ← catálogo C18/C22/C24/GL24h + defaults
│   └── format.ts              ← números, unidades, mm/m
│
├── types/
│   └── index.ts               ← Opening, SectionConfig, Sections, PanelState…
│
├── state/                     ← lógica de estado, fuera de componentes
│   ├── panelReducer.ts        ← draft → active + flag "dirty"
│   └── useSolver.ts           ← llamada al backend + isCalculating
│
├── hooks/                     ← composición de estado + efectos
│   ├── usePanelDraft.ts       ← borrador + confirmación al calcular
│   ├── useCalculation.ts      ← ciclo Calcular (loading, error, resultado)
│   └── useCamera3D.ts         ← rot/pan/zoom/drag
│
├── components/
│   ├── ui/                    ← primitivos reutilizables (DRY)
│   │   ├── Button.tsx         ← primary / ghost / wood / loading
│   │   ├── Field.tsx          ← label + hint + children
│   │   ├── NumberInput.tsx    ← input numérico con stepper + unidad
│   │   ├── Select.tsx
│   │   ├── Toggle.tsx
│   │   ├── StatusPill.tsx     ← draft / ok / warn / bad
│   │   └── Card.tsx
│   │
│   ├── topbar/
│   │   ├── Topbar.tsx
│   │   └── ProjectMeta.tsx
│   │
│   ├── editor/                ← vista de diseño
│   │   ├── EditorPanel.tsx    ← sidebar 340px
│   │   ├── CanvasArea.tsx     ← canvas 2D + toolbar
│   │   ├── sections/
│   │   │   ├── PanelSection.tsx       ← ancho/alto/altura edificio
│   │   │   ├── OpeningsSection.tsx    ← lista huecos + form
│   │   │   ├── SectionsSection.tsx    ← secciones por elemento
│   │   │   ├── WindSection.tsx        ← aspereza, Cp, cargas
│   │   │   └── AdvancedSection.tsx    ← colapsado por defecto
│   │   ├── OpeningForm.tsx
│   │   ├── HuecoList.tsx
│   │   └── HuecoCard.tsx
│   │
│   ├── results/               ← vista de resultados (aparte)
│   │   ├── ResultsView.tsx
│   │   ├── StatusHero.tsx     ← % global + estado
│   │   ├── ElementCard.tsx    ← un elemento estructural
│   │   ├── RatioBar.tsx
│   │   └── CheckList.tsx
│   │
│   ├── catalog/
│   │   ├── SectionCatalog.tsx ← modal con secciones guardadas
│   │   └── SectionPicker.tsx
│   │
│   └── canvas/
│       ├── PanelCanvas2D.tsx  ← SVG del panel
│       └── PanelCanvas3D.tsx  ← 3D (opcional, aislado)
│
└── views/
    ├── EditorView.tsx         ← tab 1
    └── ResultsView.tsx        ← tab 2
```

---

## 3. Cinco principios rectores

1. **`lib/` puro** — sin imports de React. Las funciones de viento, geometría, framing y validación se testan sin montar componentes. Es lo que más urge sacar de `App.tsx`.
2. **Tipos centralizados** en `types/index.ts` — un solo lugar para `Opening`, `Sections`, `PanelState`. Ahora están desperdigados entre 8+ interfaces.
3. **UI primitives primero** — `Button`, `Field`, `NumberInput`, `StatusPill` se usan 30+ veces cada uno. Definirlos antes evita duplicación de clases en cada componente.
4. **Estado separado de UI** — `panelReducer.ts` decide cuándo un draft se vuelve active (al pulsar Calcular); los componentes solo leen y emiten acciones.
5. **Composición > configuración** — `<EditorPanel>` no sabe de viento, solo compone `<PanelSection>` + `<OpeningsSection>` + `<SectionsSection>` + `<WindSection>`. Si cambias el orden, tocas un archivo.

---

## 4. Orden de ataque (de bajo riesgo a alto)

| # | Tarea | Archivos nuevos | Por qué primero |
|---|-------|-----------------|-----------------|
| 1 | Crear `types/index.ts` y `lib/{wind,validation,sections,format}.ts` | 5 | Cero riesgo, alto valor. Funciones puras testeables de inmediato. |
| 2 | Crear `components/ui/*` (Button, Field, NumberInput, Select, Toggle, StatusPill, Card) | 7 | Lo que más se duplica. Reutilizable para todo el resto. |
| 3 | Crear `state/panelReducer.ts` y `hooks/usePanelDraft.ts` | 2 | Centraliza la lógica draft↔active. |
| 4 | Crear `views/EditorView.tsx` + `components/editor/*` con datos reales del reducer | 8 | Sustituye el sidebar actual. La app sigue funcionando con el canvas viejo. |
| 5 | Crear `views/ResultsView.tsx` + `components/results/*` | 5 | Vista de resultados aparte. Se conecta al resultado del solver. |
| 6 | Crear `components/canvas/PanelCanvas2D.tsx` | 1 | El canvas más complejo, último para no bloquear el resto. |
| 7 | Mover 3D a `components/canvas/PanelCanvas3D.tsx` y `lib/geometry.ts` | 2 | Aislado, opcional, no bloquea. |
| 8 | `App.tsx` final = `<Topbar>` + `<EditorView> \| <ResultsView>` | 1 | El archivo de 3.585 líneas debería quedar en <100. |

**Resultado esperado por paso:**
- Tras paso 1: `vitest` o `node --test` puede ejecutar funciones de viento, validar inputs y formatear números.
- Tras paso 2: un `<StatusPill status="ok" />` está disponible para todas las vistas.
- Tras paso 4: el sidebar nuevo está montado con datos reales; el canvas viejo sigue siendo 3D.
- Tras paso 8: `App.tsx` es un router de tabs de ~80 líneas.

---

## 5. Convenciones

- **Naming:** PascalCase para componentes, camelCase para hooks y funciones, kebab-case para archivos de tipo (`panel-reducer.ts` si se prefiere explícito, pero el árbol propuesto usa `panelReducer.ts` por coherencia con `state/`).
- **Imports:** barrel files solo cuando aporten valor (`components/ui/index.ts` para re-exports). Evitar barrels en `lib/` — importar explícito.
- **Props:** tipar siempre con `type Props = { ... }` local, salvo tipos compartidos que van a `types/index.ts`.
- **Estilos:** mantener convención actual (CSS-in-JS o clases Tailwind del proyecto). No introducir nueva librería de estilos en este refactor.
- **Tests:** añadir test unitario a cada archivo de `lib/` en el mismo paso que se crea. No dejar `lib/` sin cobertura.

---

## 6. Riesgos y mitigación

| Riesgo | Mitigación |
|--------|------------|
| Romper el solver al extraer lógica | Paso 1 es **solo extracción** — mover código sin cambiar comportamiento; comparar resultados antes/después. |
| Regresión visual durante el refactor | El canvas 3D viejo sigue montado hasta el paso 7; pasos 4-6 conviven con la vista anterior. |
| Conflictos con el estado global actual | Identificar primero el store existente (si lo hay) y migrar a `panelReducer` gradualmente, no en big-bang. |
| Pérdida de tipos durante la división | `types/index.ts` se crea en el paso 1; el resto del refactor importa siempre desde ahí. |

---

## 7. Próximo paso

Empezar por el **paso 1**:
1. Crear `frontend/src/types/index.ts` con las interfaces extraídas.
2. Crear `frontend/src/lib/wind.ts` con la lógica CTE (qb, ce, qe, aspereza).
3. Crear `frontend/src/lib/validation.ts` para validar huecos y secciones.
4. Crear `frontend/src/lib/sections.ts` con el catálogo C18/C22/C24/GL24h y defaults.
5. Crear `frontend/src/lib/format.ts` para números, unidades y conversión mm/m.
6. Añadir un test mínimo por archivo (puede ser `*.test.ts` junto al archivo).

Cuando me confirmes, arranco con el paso 1.
