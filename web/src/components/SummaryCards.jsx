import { fmt, monthLabel, sum, toISODate } from '../lib/format.js';
import Icon from '../nav/Icon.jsx';

const TITLE = { mes: 'Saldo do mês', ano: 'Saldo do ano' };

/** Saldo do período em destaque; ganhos e gastos explicam de onde ele vem. */
export default function SummaryCards({ data, period, span }) {
  const activeFixed = data.fixed.filter((f) => f.active);
  const fixedTotal = sum(activeFixed) * span.fixedMonths;
  const dailyTotal = sum(data.daily);
  const fixedIncomeTotal = sum(data.fixedIncome.filter((f) => f.active)) * span.fixedMonths;
  const variableIncomeTotal = sum(data.income);
  const incomeTotal = fixedIncomeTotal + variableIncomeTotal;
  const spent = fixedTotal + dailyTotal;
  const balance = incomeTotal - spent;

  const isMonth = period.kind === 'mes';
  const average = span.days ? dailyTotal / span.days : 0;
  const todaySpent = sum(data.daily.filter((e) => e.spent_on === toISODate(new Date())));
  const months = span.fixedMonths;
  const fixedLabel = isMonth ? 'Fixos' : period.kind === 'datas' ? 'Fixos, pelos dias' : `Fixos, ${months} ${months === 1 ? 'mês' : 'meses'}`;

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
        {TITLE[period.kind] || 'Saldo do período'}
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
              [isMonth ? 'Do mês' : 'Lançados', variableIncomeTotal],
              [fixedLabel, fixedIncomeTotal],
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
              [fixedLabel, fixedTotal],
            ])}
          </dl>
        </div>
      </div>
      <p className="muted small">
        {span.hasToday ? `Hoje você gastou ${fmt(todaySpent)}. ` : ''}A média do dia a dia é {fmt(average)} por dia.
        {span.late && ` Os fixos contam a partir de ${monthLabel(span.from.getFullYear(), span.from.getMonth()).toLowerCase()}, quando começam os seus lançamentos.`}
      </p>
    </section>
  );
}
