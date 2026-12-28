import { useWords } from '../hooks/useAuth.jsx';
import { fmt, groupByDate } from '../lib/format.js';
import { WEEKDAYS, isDayOff } from '../lib/driver.js';
import { HORIZON_DAYS } from '../lib/uberGoal.js';
import Icon, { IconTile } from '../nav/Icon.jsx';
import { useNav } from '../nav/router.jsx';
import { EmptyState } from '../ui/States.jsx';
import Alerts from './Alerts.jsx';

const when = (days) => (days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`);

function Bill({ b }) {
  const w = useWords();
  const income = b.kind === 'income';
  const short = !income && b.shortfall > 0.5;
  return (
    <div className="item">
      <IconTile name={w.icon(b.item.category)} tone={income ? 'green' : short ? 'red' : 'blue'} />
      <span className="item-main">
        <strong>{b.item.description}</strong>
        <small className={short ? 'danger-text' : ''}>{income ? 'a receber' : short ? `faltam ${fmt(b.shortfall)}` : 'coberta no ritmo atual'}</small>
      </span>
      <span className="item-value">
        <strong className={income ? 'positive' : ''}>{income ? `+ ${fmt(b.amount)}` : fmt(b.amount)}</strong>
      </span>
    </div>
  );
}

// Contas dos próximos 30 dias, com a projeção "nesse ritmo"
export default function BillsTab({ goal, alerts }) {
  const { openSheet } = useNav();
  const w = useWords();
  const { schedule, pace } = goal;
  const bills = schedule.filter((b) => b.kind === 'expense');
  const total = (list) => list.reduce((a, b) => a + b.amount, 0);
  const income = total(schedule.filter((b) => b.kind === 'income'));
  const short = bills.reduce((a, b) => a + b.shortfall, 0);

  if (!schedule.length)
    return (
      <div className="tile">
        <EmptyState
          title="Nenhuma conta com vencimento"
          text={`Cadastre suas contas com o dia do vencimento para ver os próximos ${HORIZON_DAYS} dias aqui.`}
          action="Cadastrar conta"
          onAction={() => openSheet({ type: 'gasto-fixo' })}
        />
      </div>
    );

  return (
    <>
      <section className="tile balance" aria-labelledby="a-vencer">
        <h2 id="a-vencer" className="label">
          A pagar nos próximos {HORIZON_DAYS} dias
        </h2>
        <strong className="huge">{fmt(total(bills))}</strong>
        <dl className="rows">
          <div>
            <dt>Ganhos fixos a receber</dt>
            <dd className={income > 0 ? 'positive' : ''}>{fmt(income)}</dd>
          </div>
          <div>
            <dt>
              Nesse ritmo, vai faltar
              <small>
                {fmt(pace.netPerDay)} líquidos por dia rodado{pace.fromData ? '' : ' (sua referência)'}
              </small>
            </dt>
            <dd className={short > 0.5 ? 'negative' : 'positive'}>{short > 0.5 ? fmt(short) : 'nada'}</dd>
          </div>
        </dl>
      </section>

      <Alerts alerts={alerts} />

      <ol className="agenda">
        {groupByDate(schedule, 'iso').map(([iso, list]) => {
          const d = list[0].date;
          return (
            <li key={iso}>
              <div className="agenda-date">
                <strong>{d.getDate()}</strong>
                <span>{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>
              </div>
              <div className="tile">
                <p className="agenda-when">
                  {WEEKDAYS[d.getDay()]}, {when(list[0].days)}
                  {isDayOff(d, goal.daysOff) && <span className="tag">folga</span>}
                </p>
                {list.map((b) => (
                  <Bill key={`${b.kind}-${b.item.id}`} b={b} />
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <details className="explain tile">
        <summary>
          Como essa previsão é feita
          <Icon name="down" size={18} />
        </summary>
        <p className="muted small">
          Saldo disponível hoje ({fmt(goal.available)}), mais {fmt(pace.netPerDay)} por dia de trabalho (faturamento menos {w.fuel.toLowerCase()} e
          reserva) e os ganhos fixos, menos as contas e os gastos do dia a dia previstos ({fmt(goal.variable.perDay)} por dia). Contas sem
          dia de vencimento não aparecem aqui.
        </p>
      </details>
    </>
  );
}
