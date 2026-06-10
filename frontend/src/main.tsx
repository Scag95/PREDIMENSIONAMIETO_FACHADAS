import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import EditorView from './views/EditorView.tsx'
import ResultsView from './views/ResultsView.tsx'

/**
 * Mini-router por hash:
 *   - Sin hash (o `#editor-v2`) → EditorView (vista principal).
 *   - `#results`                 → ResultsView (vista de resultados).
 *
 * El refactor cubre ambas vistas. La entrada por defecto es `EditorView`,
 * que es la pantalla de diseño. Calcular navega a `#results`; desde allí
 * "Volver al diseño" devuelve al editor con los valores conservados.
 */
function Root() {
  const [hash, setHash] = useState<string>(window.location.hash);

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (hash === '#results') {
    return <ResultsView />;
  }
  return <EditorView />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
