/**
 * TextInput — input de texto plano con la misma forma visual que NumberInput.
 *
 * Existe para que `<Field>` pueda envolver cualquier control sin que el
 * consumidor tenga que duplicar el wrapper `.input-field` cada vez.
 */

import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

export interface TextInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  unit?: ReactNode;
  locked?: boolean;
  error?: string;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  function TextInput(
    { unit, locked = false, error, disabled, className, style, ...rest },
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
            paddingRight: unit ? '0.4rem' : '0.6rem',
            borderColor: hasError ? 'var(--danger)' : undefined,
            boxShadow: hasError ? '0 0 0 3px var(--danger-glow)' : undefined,
            opacity: locked ? 0.6 : 1,
            background: locked ? 'var(--surface-2)' : undefined,
            flex: 1,
            minWidth: 0,
          }}
        >
          <input
            ref={ref}
            type="text"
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
            }}
            {...rest}
          />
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
  },
);
