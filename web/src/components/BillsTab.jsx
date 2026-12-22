import { catIcon } from '../lib/categories.js';
import { fmt, groupByDate } from '../lib/format.js';
import { WEEKDAYS, isDayOff } from '../lib/driver.js';
import { HORIZON_DAYS } from '../lib/uberGoal.js';
import Alerts from './Alerts.jsx';

const when = (days) => (days === 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`);

function Status({ b }) {
  if (b.kind === 'income') return <span className="bill-status ok">a receber</span>;
  if (b.shortfall > 0.5) return <span className="bill-status danger">faltam {fmt(b.shortfall)}</span>;
  return <span className="bill-status ok">coberta no ritmo atual</span>;
}

// Calendário de contas dos próximos 30 dias, com a projeção "nesse ritmo"
export default function BillsTab({ goal, alerts }) {
  if (!goal)
    return <div className="goal-alt">O calendário de contas mostra os próximos {HORIZON_DAYS} dias a partir de hoje. Volte para o mês atual.</div>;

  const { schedule, pace } = goal;
  const bills = schedule.filter((b) => b.kind === 'expense');
  const totalBills = bills.reduce((a, b) => a + b.amount, 0);
  const totalIncome = schedule.filter((b) => b.kind === 'income').reduce((a, b) => a + b.amount, 0);
  const totalShort = bills.reduce((a, b) => a + b.shortfall, 0);
  const groups = groupByDate(schedule, 'iso');

  return (
    <>
      <div className="stat-grid">
        <div className="stat">
          <span className="label">Contas nos próximos {HORIZON_DAYS} dias</span>
          <strong>{fmt(totalBills)}</strong>
          <span className="hint">
            {bills.length} {bills.length === 1 ? 'vencimento' : 'vencimentos'}
          </span>
        </div>
        <div className="stat">
          <span className="label">Ganhos fixos a receber</span>
          <strong className="positive">{fmt(totalIncome)}</strong>
          <span className="hint">no mesmo período</span>
        </div>
        <div className={`stat ${totalShort > 0.5 ? 'neg' : ''}`}>
          <span className="label">Nesse ritmo, vai faltar</span>
          <strong>{fmt(totalShort)}</strong>
          <span className="hint">
            ritmo: {fmt(pace.netPerDay)} líquidos por dia rodado{pace.fromData ? '' : ' (referência)'}
          </span>
        </div>
      </div>

      <Alerts alerts={alerts} />

      <div className="list bill-agenda">
        {!schedule.length ? (
          <div className="empty">
            Nenhuma conta com dia de vencimento nos próximos {HORIZON_DAYS} dias.
            <br />
            Cadastre o dia de vencimento em "Gastos fixos".
          </div>
        ) : (
          groups.map(([iso, list]) => {
            const d = list[0].date;
            const off = isDayOff(d, goal.daysOff);
            return (
              <div className="day-group" key={iso}>
                <div className="day-header">
                  <span>
                    {WEEKDAYS[d.getDay()]}, {d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}
                    {off ? ' · folga' : ''}
                  </span>
                  <span>{when(list[0].days)}</span>
                </div>
                {list.map((b) => (
                  <div className={`item ${b.shortfall > 0.5 ? 'bill-short' : ''}`} key={`${b.kind}-${b.item.id}-${iso}`}>
                    <span className="item-icon">{catIcon(b.item.category)}</span>
                    <div className="item-main">
                      <span className="item-title">{b.item.description}</span>
                      <span className="item-sub">
                        <Status b={b} />
                        {b.kind === 'expense' && ` · ${b.workDays} ${b.workDays === 1 ? 'dia' : 'dias'} de trabalho até lá`}
                      </span>
                    </div>
                    <span className={`item-amount ${b.kind === 'income' ? 'positive' : ''}`}>{fmt(b.amount)}</span>
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>
      <p className="muted small">
        Projeção: saldo disponível hoje ({fmt(goal.available)}) + {fmt(pace.netPerDay)} por dia de trabalho (faturamento − combustível −
        reserva) + ganhos fixos − contas − gastos do dia a dia previstos ({fmt(goal.variable.perDay)}/dia). Contas sem dia de vencimento
        não aparecem aqui.
      </p>
    </>
  );
}
