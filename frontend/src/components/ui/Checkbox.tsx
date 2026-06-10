/**
 * Checkbox — checkbox accesible con label alineado.
 *
 * Reemplaza el patrón `.checkbox-container` + `<input type="checkbox">` +
 * `<span>` que se usa en los toggles de "Invertir modulado", "Ver
 * deformada", etc. Mantiene la accesibilidad nativa del `<input>` (es el
 * control que el lector de pantallas anuncia) y solo decora el aspecto.
 */

import { type InputHTMLAttributes } from 'react';

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hint?: string;
}

export function Checkbox({
  label,
  hint,
  checked,
  disabled,
  className,
  ...rest
}: CheckboxProps) {
  return (
    <label
      className={['checkbox-container', className].filter(Boolean).join(' ')}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        {...rest}
      />
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span>{label}</span>
        {hint && (
          <span
            style={{
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
              fontWeight: 400,
            }}
          >
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}
