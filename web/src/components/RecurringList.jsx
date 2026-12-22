import { useWords } from '../hooks/useAuth.jsx';
import { fmt, sum } from '../lib/format.js';
import Icon, { IconTile } from '../nav/Icon.jsx';
import { useNav } from '../nav/router.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { EmptyState } from '../ui/States.jsx';

/** Gastos fixos ou ganhos fixos: lista com liga/desliga. Tocar no item abre a edição no painel. */
export default function RecurringList({ title, type, cfg, items, onToggled }) {
  const w = useWords();
  const toast = useToast();
  const { openSheet } = useNav();
  const add = () => openSheet({ type });

  const toggle = async (item, active) => {
    onToggled(item.id, active); // responde na hora; volta atrás se não salvar
    try {
      await cfg.api.update(item.id, { active });
      onToggled(item.id, active, true);
    } catch (err) {
      onToggled(item.id, !active);
      toast('Não deu para atualizar: ' + err.message, 'error');
    }
  };

  return (
    <section className="tile">
      <header className="tile-head">
        <div>
          <h2 className="tile-title">{title}</h2>
          {items.length > 0 && <p className="tile-total">{fmt(sum(items.filter((i) => i.active)))} por mês</p>}
        </div>
        {items.length > 0 && (
          <button type="button" className="btn soft" onClick={add} aria-label={cfg.addLabel}>
            <Icon name="plus" size={20} weight="bold" />
            Adicionar
          </button>
        )}
      </header>
      {!items.length ? (
        <EmptyState mascot={!cfg.positive} title={cfg.emptyTitle} text={cfg.emptyText} action={cfg.addLabel} onAction={add} />
      ) : (
        <>
          {items.map((f) => (
            <div className={`item-row ${f.active ? '' : 'inactive'}`} key={f.id}>
              <button type="button" className="item" onClick={() => openSheet({ type, editItem: f })}>
                <IconTile name={w.icon(f.category)} tone={cfg.positive ? 'green' : 'blue'} />
                <span className="item-main">
                  <strong>{f.description}</strong>
                  <small>{!f.active ? 'desligado' : f[cfg.dayField] ? `${cfg.dayText} ${f[cfg.dayField]}` : 'sem dia marcado'}</small>
                </span>
                <span className="item-value">
                  <strong className={cfg.positive ? 'positive' : ''}>{fmt(f.amount)}</strong>
                </span>
              </button>
              <label className="switch">
                <input type="checkbox" role="switch" checked={f.active} onChange={(e) => toggle(f, e.target.checked)} aria-label={`${f.description} conta no mês`} />
                <i aria-hidden="true" />
              </label>
            </div>
          ))}
          <p className="muted small">{cfg.hint}</p>
        </>
      )}
    </section>
  );
}
