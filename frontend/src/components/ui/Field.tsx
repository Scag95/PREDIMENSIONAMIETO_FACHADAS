/**
 * Field — wrapper de campo de formulario.
 *
 * Encapsula el patrón `.input-container` + `<label>` + `<input>` que se
 * repite docenas de veces en App.tsx. El label se asocia automáticamente al
 * input del hijo mediante un `id` generado por `useId` (o el `htmlFor` que
 * pase el consumidor si quiere controlarlo).
 *
 * Uso:
 *   <Field label="Ancho del panel" hint="Entre 1 y 15 m" required>
 *     {(id) => <NumberInput id={id} value={w} onChange={setW} unit="m" />}
 *   </Field>
 *
 * El patrón de render-prop es deliberado: la `id` debe llegar al control
 * nativo para que el click del label haga foco en el input. Si el consumidor
 * prefiere controlar la `id`, puede pasar `htmlFor` y poner el `id` a mano
 * en su input.
 */

import { useId, type ReactNode } from 'react';

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  locked?: boolean;
  htmlFor?: string;
  className?: string;
  children: (id: string) => ReactNode;
}

export function Field({
  label,
  hint,
  error,
  required,
  locked,
  htmlFor,
  className,
  children,
}: FieldProps) {
  const generatedId = useId();
  const id = htmlFor ?? generatedId;

  return (
    <div className={['input-container', className].filter(Boolean).join(' ')}>
      <label
        htmlFor={id}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <span>
          {label}
          {required && (
            <span style={{ color: 'var(--danger)', marginLeft: 4 }} aria-hidden>
              *
            </span>
          )}
        </span>
        {locked && (
          <span
            style={{
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
            }}
            title="Valor fijado por la configuración del proyecto"
          >
            🔒 fijo
          </span>
        )}
      </label>
      {children(id)}
      {error ? (
        <span
          style={{
            fontSize: '0.75rem',
            color: 'var(--danger)',
            marginTop: 2,
          }}
          role="alert"
        >
          {error}
        </span>
      ) : hint ? (
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
