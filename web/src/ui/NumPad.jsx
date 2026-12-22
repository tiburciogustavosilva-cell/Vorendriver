import Icon from '../nav/Icon.jsx';

// Celular e tablet: o app mostra o próprio teclado. Com mouse, vale o teclado físico.
export const TOUCH = window.matchMedia('(pointer: coarse)').matches;
// Mantém o campo focado sem abrir o teclado do aparelho por cima do nosso
export const padInput = TOUCH ? { inputMode: 'none' } : {};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '00'];

/** Aplica uma tecla ao texto do campo: "28" + "0" → "280". No máximo 2 casas depois da vírgula. */
export function applyKey(value, key) {
  // Quem digitou no teclado físico pode ter usado ponto: 1.250 → 1250, 12.5 → 12,5
  const v = String(value || '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace('.', ',');
  if (key === 'apagar') return v.slice(0, -1);
  if (key === ',') return v.includes(',') ? v : `${v || '0'},`;
  const [whole, cents] = v.split(',');
  if (cents != null) return `${whole},${(cents + key).slice(0, 2)}`;
  return (whole + key).replace(/^0+(?=\d)/, '').slice(0, 7);
}

/** Teclado numérico com o Salvar ao alcance do polegar. */
export default function NumPad({ onKey, onSave, busy, label }) {
  const press = (key) => {
    navigator.vibrate?.(8);
    onKey(key);
  };
  return (
    // sem tirar o foco do campo ao tocar nas teclas
    <div className="numpad" role="group" aria-label="Teclado numérico" onMouseDown={(e) => e.preventDefault()}>
      {KEYS.map((k) => (
        <button key={k} type="button" className="key" aria-label={k === ',' ? 'Vírgula' : undefined} onClick={() => press(k)}>
          {k}
        </button>
      ))}
      <button type="button" className="key back" aria-label="Apagar" onClick={() => press('apagar')}>
        <Icon name="backspace" size={26} />
      </button>
      <button type="button" className="key save" aria-label={busy ? 'Salvando' : label} aria-busy={busy} disabled={busy} onClick={onSave}>
        <Icon name="check" size={24} weight="bold" />
        {busy ? 'Salvando' : 'Salvar'}
      </button>
    </div>
  );
}
