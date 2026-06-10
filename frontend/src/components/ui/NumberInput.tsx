/**
 * NumberInput — input numérico con unidad, stepper y validación.
 *
 * Reemplaza el patrón `<input type="number" className="input-field">` que
 * se repite 30+ veces en App.tsx. La unidad se renderiza a la derecha
 * (estilo wireframe v3) y el stepper +/- opcional acelera el ajuste.
 *
 * Por convención del proyecto, las longitudes se escriben en METROS
 * (`step` típico 0.05 o 0.1) y las secciones en MILÍMETROS (`step` 5 o 10).
 * El formateo visible se hace fuera con `lib/format.ts` (fmtMeters, etc.).
 */

import {
  forwardRef,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { Minus, Plus } from 'lucide-react';

export interface NumberInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  /** Sufijo de unidad ("m", "mm", "kN/m²"). Si se omite, no se muestra. */
  unit?: ReactNode;
  /** Si true, muestra los botones - y + para ajustar el valor. */
  stepper?: boolean;
  /** Factor que suma/resta con cada click del stepper. Default: igual a `step`. */
  stepAmount?: number;
  /** Si true, el input se renderiza deshabilitado visualmente. */
  locked?: boolean;
  /** Mensaje de error a mostrar debajo. */
  error?: string;
}

export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    {
      value,
      onChange,
      unit,
      stepper = false,
      stepAmount,
      step,
      min,
      max,
      locked = false,
      error,
      disabled,
      className,
      style,
      onBlur,
      ...rest
    },
    ref,
  ) {
    const numericStep = stepAmount ?? (typeof step === 'number' ? step : 1);

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      // Permitimos cadena vacía para que el usuario pueda borrar; el padre
      // decide qué hacer con NaN (típicamente, clamp al min).
      if (raw === '') {
        onChange(Number.NaN);
        return;
      }
      const parsed = parseFloat(raw);
      onChange(parsed);
    };

    const handleStep = (direction: 1 | -1) => {
      const current = Number.isFinite(value) ? value : Number(min ?? 0);
      const next = current + direction * numericStep;
      const clamped =
        typeof min === 'number' && next < min
          ? Number(min)
          : typeof max === 'number' && next > max
            ? Number(max)
            : next;
      onChange(clamped);
    };

    const hasError = Boolean(error);

    return (
      <div
        className={['input-field-wrap', className].filter(Boolean).join(' ')}
        style={{
          display: 'flex',
          alignItems: 'stretch',
          gap: 4,
          width: '100%',
          ...style,
        }}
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
            type="number"
            value={Number.isFinite(value) ? value : ''}
            onChange={handleChange}
            step={step}
            min={min}
            max={max}
            disabled={disabled || locked}
            onBlur={onBlur}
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
              fontVariantNumeric: 'tabular-nums',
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
        {stepper && (
          <div style={{ display: 'flex', gap: 2 }}>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(-1)}
              disabled={locked || disabled}
              aria-label="Disminuir valor"
              style={{
                width: 28,
                height: 'auto',
                border: '1px solid var(--border-card)',
                borderRadius: 6,
                background: 'var(--bg-card)',
                color: 'var(--text-secondary)',
                cursor: locked || disabled ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Minus size={12} />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => handleStep(1)}
              disabled={locked || disabled}
              aria-label="Aumentar valor"
              style={{
                width: 28,
                height: 'auto',
                border: '1px solid var(--border-card)',
                borderRadius: 6,
                background: 'var(--bg-card)',
                color: 'var(--text-secondary)',
                cursor: locked || disabled ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={12} />
            </button>
          </div>
        )}
      </div>
    );
  },
);
