/**
 * Barrel de primitivos UI reutilizables.
 *
 * Importar desde `'../components/ui'` (no desde los archivos individuales)
 * para poder reorganizar internamente sin tocar los consumidores.
 */

export { Button, type ButtonProps, type ButtonVariant, type ButtonSize } from './Button';
export { Field, type FieldProps } from './Field';
export { NumberInput, type NumberInputProps } from './NumberInput';
export { TextInput, type TextInputProps } from './TextInput';
export { Select, type SelectProps, type SelectOption } from './Select';
export { Checkbox, type CheckboxProps } from './Checkbox';
export { StatusPill, type StatusPillProps, type StatusPillVariant } from './StatusPill';
export { Card, type CardProps, type CardVariant } from './Card';
export {
  ResizableDivider,
  type ResizableDividerProps,
} from './ResizableDivider';
