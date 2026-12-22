import { daysInMonth, fmt, isCurrentMonth, sum, toISODate } from '../lib/format.js';
import Icon from '../nav/Icon.jsx';

/** Saldo do mês em destaque; ganhos e gastos explicam de onde ele vem. */
export default function SummaryCards({ data, year, month }) {
  const activeFixed = data.fixed.filter((f) => f.active);
  const fixedTotal = sum(activeFixed);
  const dailyTotal = sum(data.daily);
  const fixedIncomeTotal = sum(data.fixedIncome.filter((f) => f.active));
  const variableIncomeTotal = sum(data.income);
  const incomeTotal = fixedIncomeTotal + variableIncomeTotal;
  const spent = fixedTotal + dailyTotal;
  const balance = incomeTotal - spent;

  const current = isCurrentMonth(year, month);
  const now = new Date();
  const average = dailyTotal / (current ? now.getDate() : daysInMonth(year, month));
  const todaySpent = current ? sum(data.daily.filter((e) => e.spent_on === toISODate(now))) : 0;

  const lines = (rows) =>
    rows.map(([label, value]) => (
      <div key={label}>
        <dt>{label}</dt>
        <dd>{fmt(value)}</dd>
      </div>
    ));

  return (
    <section className="tile balance" aria-labelledby="saldo-mes">
      <h2 id="saldo-mes" className="label">
        Saldo do mês
      </h2>
      <strong className={`huge ${balance < 0 ? 'negative' : ''}`}>{fmt(balance)}</strong>
      <div className="balance-sides">
        <div>
          <p className="side-title">
            <Icon name="up" size={20} weight="bold" className="ok-text" /> Ganhos
          </p>
          <strong>{fmt(incomeTotal)}</strong>
          <dl>
            {lines([
              ['Do mês', variableIncomeTotal],
              ['Fixos', fixedIncomeTotal],
            ])}
          </dl>
        </div>
        <div>
          <p className="side-title">
            <Icon name="down-trend" size={20} weight="bold" className="danger-text" /> Gastos
          </p>
          <strong>{fmt(spent)}</strong>
          <dl>
            {lines([
              ['Dia a dia', dailyTotal],
              ['Fixos', fixedTotal],
            ])}
          </dl>
        </div>
      </div>
      <p className="muted small">
        {current ? `Hoje você gastou ${fmt(todaySpent)}. ` : ''}A média do dia a dia é {fmt(average)} por dia.
      </p>
    </section>
  );
}
