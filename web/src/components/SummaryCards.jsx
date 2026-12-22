import { daysInMonth, fmt, isCurrentMonth, sum, toISODate } from '../lib/format.js';

export default function SummaryCards({ data, year, month }) {
  const activeFixed = data.fixed.filter((f) => f.active);
  const fixedTotal = sum(activeFixed);
  const dailyTotal = sum(data.daily);

  const activeFixedIncome = data.fixedIncome.filter((f) => f.active);
  const fixedIncomeTotal = sum(activeFixedIncome);
  const variableIncomeTotal = sum(data.income);
  const incomeTotal = fixedIncomeTotal + variableIncomeTotal;
  const balance = incomeTotal - fixedTotal - dailyTotal;

  let today;
  if (isCurrentMonth(year, month)) {
    const iso = toISODate(new Date());
    today = {
      label: 'Gasto hoje',
      value: sum(data.daily.filter((e) => e.spent_on === iso)),
      hint: `média de ${fmt(dailyTotal / new Date().getDate())} por dia`,
    };
  } else {
    today = { label: 'Média por dia', value: dailyTotal / daysInMonth(year, month), hint: 'gastos do dia a dia' };
  }

  return (
    <section className="cards">
      <div className="card">
        <span className="label">Ganhos do mês</span>
        <strong className="positive">{fmt(incomeTotal)}</strong>
        <span className="hint">
          fixos {fmt(fixedIncomeTotal)} + outros {fmt(variableIncomeTotal)}
        </span>
      </div>
      <div className="card">
        <span className="label">Gastos fixos</span>
        <strong>{fmt(fixedTotal)}</strong>
        <span className="hint">
          {activeFixed.length} {activeFixed.length === 1 ? 'conta ativa' : 'contas ativas'}
        </span>
      </div>
      <div className="card">
        <span className="label">Gastos do dia a dia</span>
        <strong>{fmt(dailyTotal)}</strong>
        <span className="hint">
          {data.daily.length} {data.daily.length === 1 ? 'lançamento' : 'lançamentos'}
        </span>
      </div>
      <div className="card">
        <span className="label">Total de gastos</span>
        <strong className="negative">{fmt(fixedTotal + dailyTotal)}</strong>
        <span className="hint">fixos + dia a dia</span>
      </div>
      <div className={`card highlight ${balance < 0 ? 'is-negative' : ''}`}>
        <span className="label">Saldo do mês</span>
        <strong>{fmt(balance)}</strong>
        <span className="hint">ganhos − gastos</span>
      </div>
      <div className="card">
        <span className="label">{today.label}</span>
        <strong>{fmt(today.value)}</strong>
        <span className="hint">{today.hint}</span>
      </div>
    </section>
  );
}
