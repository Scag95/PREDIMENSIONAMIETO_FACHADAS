/**
 * Vista de resultados — entrada desde el router de `main.tsx`.
 *
 * Re-exporta `ResultsView` desde `components/results/`. Sigue el mismo
 * patrón que `views/EditorView.tsx` (un punto de entrada por vista, que
 * internamente vive en `components/` para mantener `views/` plano).
 */

export { ResultsView } from '../components/results/ResultsView';
export { ResultsView as default } from '../components/results/ResultsView';
