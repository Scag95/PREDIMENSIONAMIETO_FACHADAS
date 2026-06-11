/**
 * Barrel de componentes del editor.
 *
 * Permite importar de forma estable desde el resto de la app:
 *   import { EditorPanel, CanvasArea } from '../components/editor';
 */

export { EditorPanel, type EditorPanelProps } from './EditorPanel';
export { CanvasArea, type CanvasAreaProps } from './CanvasArea';
export { SectionHeader, type SectionHeaderProps } from './SectionHeader';
export {
  AdvancedDrawer,
  type AdvancedDrawerProps,
  type AdvancedTab,
} from './AdvancedDrawer';

export { PanelSection } from './sections/PanelSection';
export { OpeningsSection } from './sections/OpeningsSection';
export { SectionsSection } from './sections/SectionsSection';
export {
  WindLoadsSection,
  type WindLoadsState,
  type WindLoadsSectionProps,
} from './sections/WindLoadsSection';
