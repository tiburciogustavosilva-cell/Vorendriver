import { useId } from 'react';

// Campo com rótulo sempre visível acima e mensagem de erro logo abaixo (lida pelo leitor de tela)
export function Field({ label, hint, error, children, optional }) {
  const id = useId();
  const errId = `${id}-erro`;
  const hintId = `${id}-dica`;
  const describedBy = [error ? errId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="optional"> (opcional)</span>}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint && !error && (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={errId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Valor em R$: teclado numérico com vírgula, aceita "1.234,56"
export function MoneyInput({ value, onChange, autoFocus, placeholder = '0,00', ...props }) {
  return (
    <div className="money-input">
      <span aria-hidden="true">R$</span>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="next"
        placeholder={placeholder}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
        {...props}
      />
    </div>
  );
}

// Número comum (km, horas): também aceita vírgula
export function NumberInput({ value, onChange, suffix, placeholder, ...props }) {
  return (
    <div className="money-input">
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="next"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
        {...props}
      />
      {suffix && <span aria-hidden="true">{suffix}</span>}
    </div>
  );
}

// Grupo de botões de escolha única (ex.: Hoje | Ontem | Outra)
export function Segmented({ label, options, value, onChange, className = '' }) {
  return (
    <div className={`segmented ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
