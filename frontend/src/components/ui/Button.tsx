/**
 * Button — primitivo UI para acciones.
 *
 * Replica el visual de la clase `.btn-calculate` del CSS global pero acepta
 * variantes (`primary`, `ghost`, `wood`, `danger`) y un estado `loading`
 * que deshabilita el botón y muestra un spinner. Todos los atributos HTML
 * de `<button>` se pasan tal cual al elemento nativo.
 *
 * El botón acepta `style` para gradientes inline (caso típico en la app
 * actual: gradiente naranja para "Calcular" o cian para "Puerta"). Los
 * gradientes se migrarán a variantes reales en un paso posterior.
 */

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'ghost' | 'wood' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children?: ReactNode;
}

const baseClass = 'btn-calculate';

function variantClass(variant: ButtonVariant): string {
  switch (variant) {
    case 'primary':
      return '';
    case 'ghost':
      return 'btn-ghost';
    case 'wood':
      return 'btn-wood';
    case 'danger':
      return 'btn-danger';
  }
}

function sizeStyle(size: ButtonSize): { fontSize: string; padding: string } {
  switch (size) {
    case 'sm':
      return { fontSize: '0.8rem', padding: '0.4rem 0.75rem' };
    case 'md':
      return { fontSize: '0.9rem', padding: '0.6rem 1rem' };
    case 'lg':
      return { fontSize: '1rem', padding: '0.8rem 1.25rem' };
  }
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    disabled,
    className,
    children,
    style,
    type = 'button',
    ...rest
  },
  ref,
) {
  const classes = [baseClass, variantClass(variant), className]
    .filter(Boolean)
    .join(' ');

  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      className={classes}
      style={{
        ...sizeStyle(size),
        width: fullWidth ? '100%' : undefined,
        opacity: isDisabled ? 0.7 : 1,
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        ...style,
      }}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <Loader2 size={14} style={{ animation: 'spin 0.7s linear infinite' }} />
      ) : (
        leftIcon
      )}
      {children}
      {!loading && rightIcon}
    </button>
  );
});
