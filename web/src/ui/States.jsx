import Icon from '../nav/Icon.jsx';

/** Lista vazia: diz o que falta e já oferece o próximo passo. */
export function EmptyState({ title, text, action, onAction, mascot = true }) {
  return (
    <div className="empty">
      {mascot && <img src="/mascote.webp" alt="" width="99" height="120" loading="lazy" />}
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action && (
        <button type="button" className="btn primary" onClick={onAction}>
          <Icon name="plus" size={20} />
          {action}
        </button>
      )}
    </div>
  );
}

export function ErrorState({ text, onRetry }) {
  return (
    <div className="tile empty" role="alert">
      <Icon name="alert" size={36} className="danger-text" />
      <strong>Não deu para carregar</strong>
      <p>{text}</p>
      <button type="button" className="btn ghost" onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  );
}

export const Skeleton = ({ rows = 1, tall = false }) => (
  <div className="skeleton-group" role="status" aria-busy="true" aria-label="Carregando">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className={`skeleton ${tall && i === 0 ? 'tall' : ''}`} />
    ))}
  </div>
);
