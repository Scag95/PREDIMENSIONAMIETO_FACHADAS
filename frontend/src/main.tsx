import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import EditorView from './views/EditorView.tsx'
import ResultsView from './views/ResultsView.tsx'

/**
 * Mini-router por hash:
 *   - Sin hash (o cualquier otro) → App legacy (la app actual).
 *   - `#editor-v2`               → EditorView (nueva UI del refactor).
 *   - `#results`                 → ResultsView (vista de resultados, paso 5+).
 *
 * Lo dejamos aquí en lugar de añadir react-router porque el refactor irá
 * sustituyendo App.tsx en pasos sucesivos. Cuando la nueva UI cubra todo,
 * `EditorView` pasará a ser la entrada por defecto.
 */
function Root() {
  const [hash, setHash] = useState<string>(window.location.hash);

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (hash === '#editor-v2') {
    return <EditorView />;
  }
  if (hash === '#results') {
    return <ResultsView />;
  }
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
