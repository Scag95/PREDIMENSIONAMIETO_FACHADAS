/**
 * ResultsView — vista principal de resultados del predimensionador.
 *
 * Compone (de arriba abajo):
 *  - Topbar en modo 'results' con "Volver al diseño" + "Recalcular"
 *  - Estado vacío (si no hay resultado guardado)
 *  - StatusHero con el resultado global + ratio + chips
 *  - ResultsToolbar con stats del input + acciones contextuales
 *  - Grid de ElementCard (uno por pieza)
 *  - CheckList con las verificaciones globales
 *
 * Datos: lee de `resultStore` (módulo singleton escrito por EditorView al
 * pulsar Calcular). Si no hay resultado, muestra un estado vacío con CTA
 * para volver al editor.
 *
 * Para esta primera iteración la vista es de sólo lectura — sólo permite
 * volver al diseño o recalcular. La edición de parámetros se hace en la
 * vista del editor.
 */

import { useMemo, useState } from 'react';
import { ArrowLeft, Hammer } from 'lucide-react';

import { Topbar } from '../topbar';
import { Button, Card } from '../ui';
import { StatusHero } from './StatusHero';
import { ElementCard } from './ElementCard';
import { CheckList } from './CheckList';
import { ResultsToolbar } from './ResultsToolbar';
import { SectionTitle } from './SectionTitle';

import { useResultStore, resultStore } from '../../state/resultStore';
import { navigate } from '../../lib/nav';
import { runMockSolver } from '../../lib/mockSolver';
import { ELEMENT_LABEL, ELEMENT_ORDER } from '../../lib/sections';
import type { LoadParams } from '../../types';

const DEFAULT_LOADS: LoadParams = {
  additionalDeadLoad: 62,
  horizontalLiveLoad: 0,
  serviceClass: 2,
};

export function ResultsView() {
  const stored = useResultStore((s) => s.current);
  const [isCalculating, setIsCalculating] = useState(false);
  const [projectName] = useState('Panel sin nombre');

  // El flag "Resultado obsoleto" se gestiona a nivel de hash: cuando el
  // usuario está aquí, mostramos el último cálculo válido. Si en un
  // futuro persistimos el draft podríamos compararlo con el snapshot.
  const isStale = false;

  const topbarStatus: 'draft' | 'modified' | 'ok' | 'warn' | 'bad' = useMemo(() => {
    if (!stored) return 'draft';
    if (stored.result.global_status === 'fail') return 'bad';
    if (stored.result.global_status === 'warn') return 'warn';
    return 'ok';
  }, [stored]);

  function handleBackToEditor() {
    if (isCalculating) return;
    navigate('#editor-v2');
  }

  async function handleRecalculate() {
    if (!stored) {
      navigate('#editor-v2');
      return;
    }
    if (isCalculating) return;
    setIsCalculating(true);
    try {
      const { result } = runMockSolver({
        panel: stored.panelSnapshot,
        wind: stored.wind,
        loads: stored.loads,
        seed: Date.now() % 100000,
      });
      resultStore.setCurrent({
        result,
        panelSnapshot: stored.panelSnapshot,
        wind: stored.wind,
        loads: stored.loads,
        calculatedAt: Date.now(),
      });
    } finally {
      // Margen para que se vea el spinner.
      await new Promise((r) => setTimeout(r, 500));
      setIsCalculating(false);
    }
  }

  // ───────────────────────────────────────────────────────────────────
  // Estado vacío: no hay cálculo todavía.
  // ───────────────────────────────────────────────────────────────────
  if (!stored) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          background: 'var(--bg-main)',
          color: 'var(--text-primary)',
        }}
      >
        <Topbar
          projectName={projectName}
          status="draft"
          canCalculate={false}
          isCalculating={false}
          mode="results"
          onCalculate={() => navigate('#editor-v2')}
          onBackToEditor={handleBackToEditor}
        />
        <main
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '2rem',
          }}
        >
          <Card
            variant="surface"
            padding="lg"
            style={{
              maxWidth: 520,
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            <div
              aria-hidden
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                background: 'var(--primary-glow)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Hammer size={26} />
            </div>
            <h2
              style={{
                fontSize: '1.4rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                letterSpacing: -0.3,
              }}
            >
              Aún no hay un cálculo
            </h2>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.95rem',
                maxWidth: 400,
                lineHeight: 1.5,
              }}
            >
              Define el panel en el editor (dimensiones, huecos, secciones y
              aspereza del entorno) y pulsa <strong>Calcular</strong> para ver
              aquí el predimensionado.
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <Button
                variant="ghost"
                size="md"
                onClick={handleBackToEditor}
                leftIcon={<ArrowLeft size={14} />}
              >
                Volver al diseño
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('#editor-v2')}
                leftIcon={<Hammer size={14} />}
              >
                Ir a calcular
              </Button>
            </div>
          </Card>
        </main>
      </div>
    );
  }

  const { result, panelSnapshot, wind, loads } = stored;
  const pieces = result.pieces ?? {};

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: 'var(--bg-main)',
        color: 'var(--text-primary)',
      }}
    >
      <Topbar
        projectName={projectName}
        status={topbarStatus}
        canCalculate={true}
        isCalculating={isCalculating}
        mode="results"
        onCalculate={handleRecalculate}
        onBackToEditor={handleBackToEditor}
      />

      <main
        style={{
          flex: 1,
          overflow: 'auto',
          padding: '1.5rem 2rem 2.5rem',
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
          }}
        >
          <StatusHero
            result={result}
            panel={panelSnapshot}
            wind={wind}
            isStale={isStale}
          />

          <ResultsToolbar
            panel={panelSnapshot}
            wind={wind}
            onBackToEditor={handleBackToEditor}
            onRecalculate={handleRecalculate}
            isCalculating={isCalculating}
          />

          {/* Grid de elementos */}
          <section aria-label="Elementos verificados">
            <SectionTitle
              eyebrow="Elementos"
              title="Comprobación pieza a pieza"
              hint={`${ELEMENT_ORDER.length} piezas`}
            />
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                gap: '0.85rem',
              }}
            >
              {ELEMENT_ORDER.map((elementKey) => {
                const piece = pieces[elementKey];
                if (!piece) return null;
                return (
                  <ElementCard
                    key={elementKey}
                    elementKey={elementKey}
                    name={ELEMENT_LABEL[elementKey]}
                    section={panelSnapshot.sections[elementKey]}
                    result={piece}
                  />
                );
              })}
            </div>
          </section>

          <CheckList
            result={result}
            wind={wind}
            loads={loads ?? DEFAULT_LOADS}
          />
        </div>
      </main>
    </div>
  );
}
