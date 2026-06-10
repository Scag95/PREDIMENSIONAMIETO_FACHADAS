/**
 * Select — `<select>` con chevron y misma forma visual que NumberInput.
 *
 * Acepta un array de `{ value, label }` o strings simples. Mantiene el
 * estilo nativo (más predecible para mobile y accesibilidad) sobre un
 * `<div>` custom.
 */

import {
  forwardRef,
  type SelectHTMLAttributes,
  type ReactNode,
} from 'react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  options: ReadonlyArray<SelectOption | string>;
  unit?: ReactNode;
  locked?: boolean;
  error?: string;
  placeholder?: string;
}

function toOption(opt: SelectOption | string): SelectOption {
  if (typeof opt === 'string') return { value: opt, label: opt };
  return opt;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    options,
    unit,
    locked = false,
    error,
    disabled,
    className,
    style,
    placeholder,
    ...rest
  },
  ref,
) {
  const hasError = Boolean(error);
  return (
    <div
      className={['input-field-wrap', className].filter(Boolean).join(' ')}
      style={{ display: 'flex', alignItems: 'center', gap: 4, ...style }}
    >
      <div
        className="input-field"
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: 0,
          paddingLeft: '0.6rem',
          paddingRight: '0.4rem',
          borderColor: hasError ? 'var(--danger)' : undefined,
          boxShadow: hasError ? '0 0 0 3px var(--danger-glow)' : undefined,
          opacity: locked ? 0.6 : 1,
          background: locked ? 'var(--surface-2)' : undefined,
          flex: 1,
          minWidth: 0,
          cursor: locked || disabled ? 'not-allowed' : 'pointer',
        }}
      >
        <select
          ref={ref}
          disabled={disabled || locked}
          style={{
            flex: 1,
            minWidth: 0,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            font: 'inherit',
            color: 'var(--text-primary)',
            padding: '0.6rem 0',
            fontSize: '0.9rem',
            cursor: 'inherit',
            appearance: 'none',
          }}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((o, i) => {
            const opt = toOption(o);
            return (
              <option key={`${opt.value}-${i}`} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            );
          })}
        </select>
        <span
          aria-hidden
          style={{
            color: 'var(--text-muted)',
            fontSize: '0.7rem',
            marginLeft: '0.4rem',
            flexShrink: 0,
            pointerEvents: 'none',
          }}
        >
          ▾
        </span>
        {unit && (
          <span
            style={{
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
              fontWeight: 500,
              marginLeft: '0.4rem',
              flexShrink: 0,
            }}
          >
            {unit}
          </span>
        )}
      </div>
    </div>
  );
});
