import { useMemo, useState } from 'react';
import { useWords } from '../hooks/useAuth.jsx';
import { fmt, formatDay, groupByDate, sum } from '../lib/format.js';
import { IconTile } from '../nav/Icon.jsx';
import { useNav } from '../nav/router.jsx';
import Icon from '../nav/Icon.jsx';
import { EmptyState } from '../ui/States.jsx';

const FILTERS = [
  { id: 'todos', label: 'Todos' },
  { id: 'dia', label: 'Dias rodados' },
  { id: 'gasto', label: 'Gastos' },
  { id: 'ganho', label: 'Ganhos' },
];
const ADD = { todos: ['dia', 'Lançar'], dia: ['dia', 'Lançar dia'], gasto: ['gasto', 'Lançar gasto'], ganho: ['ganho', 'Lançar ganho'] };
const num = (v, d = 0) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });

/**
 * Junta tudo do período numa lista só. O ganho e o combustível de um dia rodado viram um item único:
 * editar ou excluir mexe no dia inteiro.
 */
export function buildEntries(data, logs) {
  const linked = new Set(logs.flatMap((l) => [l.income_id, l.fuel_expense_id]).filter(Boolean));
  return [
    ...logs.map((l) => ({ kind: 'dia', id: l.id, date: l.date, value: Number(l.revenue) - Number(l.fuel || 0), log: l })),
    ...data.income.filter((e) => !linked.has(e.id)).map((e) => ({ kind: 'ganho', id: e.id, date: e.received_on, value: Number(e.amount), item: e })),
    ...data.daily.filter((e) => !linked.has(e.id)).map((e) => ({ kind: 'gasto', id: e.id, date: e.spent_on, value: -Number(e.amount), item: e })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

function DayItem({ entry, onOpen }) {
  const w = useWords();
  const l = entry.log;
  const km = Number(l.km_total) || 0;
  const hours = Number(l.hours) || 0;
  const facts = [km && `${num(km)} km`, hours && `${num(hours, 1)} h`, km && `${fmt(l.revenue / km)}/km`, hours && `${fmt(l.revenue / hours)}/h`, Number(l.fuel) > 0 && `${(l.fuel_category || w.fuel).toLowerCase()} ${fmt(l.fuel)}`].filter(Boolean);
  return (
    <button type="button" className="item" onClick={onOpen}>
      <IconTile name={w.vehicle === 'moto' ? 'moto' : 'wheel'} />
      <span className="item-main">
        <span className="item-line">
          <strong>Dia {w.inApp}</strong>
          <strong className="positive">+ {fmt(l.revenue)}</strong>
        </span>
        {facts.length > 0 && (
          <small className="facts">
            {facts.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </small>
        )}
      </span>
    </button>
  );
}

function EntryItem({ entry, onOpen }) {
  const w = useWords();
  const { item, kind } = entry;
  const title = w.label(item.description);
  const category = w.label(item.category);
  return (
    <button type="button" className="item" onClick={onOpen}>
      <IconTile name={w.icon(item.category)} tone={kind === 'ganho' ? 'green' : 'blue'} />
      <span className="item-main">
        <strong>{title}</strong>
        {category !== title && <small>{category}</small>}
      </span>
      <span className="item-value">
        <strong className={kind === 'ganho' ? 'positive' : ''}>{kind === 'ganho' ? `+ ${fmt(item.amount)}` : fmt(item.amount)}</strong>
      </span>
    </button>
  );
}

const PAGE = 60; // dias mostrados por vez (um ano inteiro de uma vez pesa no celular)

/** Lançamentos do período, por dia. Tocar num item abre o painel já em edição. */
export default function EntriesList({ data, logs, isMonth }) {
  const { openSheet } = useNav();
  const [filter, setFilter] = useState('todos');
  const [limit, setLimit] = useState(PAGE);
  const all = useMemo(() => buildEntries(data, logs), [data, logs]);
  const shown = filter === 'todos' ? all : all.filter((e) => e.kind === filter);
  const total = shown.reduce((a, e) => a + (e.kind === 'dia' && filter === 'dia' ? Number(e.log.revenue) : e.value), 0);
  const days = groupByDate(shown, 'date');
  const [addType, addLabel] = ADD[filter];
  const open = (e) => openSheet(e.kind === 'dia' ? { type: 'dia', editLog: e.log } : { type: e.kind, editItem: e.item });

  return (
    <>
      <div className="filters" role="group" aria-label="Mostrar">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {!shown.length ? (
        <div className="tile">
          <EmptyState title={`Nada lançado aqui neste ${isMonth ? 'mês' : 'período'}`} text="Assim que você lançar, aparece nesta lista." action={addLabel} onAction={() => openSheet({ type: addType })} />
        </div>
      ) : (
        <>
          <div className="list-head">
            <p>
              <strong>{shown.length === 1 ? '1 lançamento' : `${shown.length} lançamentos`}</strong>
              <span>
                {filter === 'todos' ? 'resultado' : filter === 'dia' ? 'faturou' : 'total'} {fmt(filter === 'gasto' ? -total : total)}
              </span>
            </p>
            <button type="button" className="btn soft" onClick={() => openSheet({ type: addType })}>
              <Icon name="plus" size={20} weight="bold" />
              {addLabel}
            </button>
          </div>
          {days.slice(0, limit).map(([date, list]) => {
            const net = sum(list.map((e) => ({ amount: e.value })));
            return (
              <section className="tile day" key={date}>
                <header>
                  <h2>{formatDay(date)}</h2>
                  {list.length > 1 && <span>{net >= 0 ? `+ ${fmt(net)}` : `− ${fmt(-net)}`}</span>}
                </header>
                {list.map((e) =>
                  e.kind === 'dia' ? <DayItem key={e.id} entry={e} onOpen={() => open(e)} /> : <EntryItem key={e.id} entry={e} onOpen={() => open(e)} />
                )}
              </section>
            );
          })}
          {days.length > limit && (
            <button type="button" className="btn soft block" onClick={() => setLimit((n) => n + PAGE)}>
              Mostrar mais dias
            </button>
          )}
        </>
      )}
    </>
  );
}
