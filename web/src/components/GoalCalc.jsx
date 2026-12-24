import { fmt } from '../lib/format.js';
import { WEEKDAYS } from '../lib/driver.js';
import { HORIZON_DAYS } from '../lib/uberGoal.js';
import { useWords } from '../hooks/useAuth.jsx';

const dm = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const perKm = (v) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`;

function deadlineLabel(d) {
  if (!d.bills.length) return `até ${dm(d.date)} (fim dos próximos ${HORIZON_DAYS} dias)`;
  return `até ${dm(d.date)}: ${d.bills.map((b) => b.item.description).join(', ')}`;
}

/** Cálculo completo da meta, passo a passo (o mesmo que ficava em "Como a meta foi calculada"). */
export default function GoalCalc({ g, settings }) {
  const { pace } = g;
  const w = useWords();
  const fuel = w.fuel.toLowerCase();
  const b = g.binding;
  const ref = Number(settings.ref_revenue);
  const row = (label, value, cls = '') => (
    <tr key={label} className={cls}>
      <td>{label}</td>
      <td>{value}</td>
    </tr>
  );
  return (
    <div className="goal-calc">
      <p className="muted small">
        Para cada vencimento: (contas até a data + gastos do dia a dia previstos − ganhos fixos − saldo disponível) ÷ dias de trabalho até a
        data. A meta é o maior desses valores (o vencimento mais apertado manda), mais {fuel} e reserva do dia.
      </p>
      <table>
        <tbody>
          {g.deadlines.map((d) => (
            <tr key={d.iso} className={d === b && g.metaNet > 0 ? 'total' : ''}>
              <td>
                {deadlineLabel(d)}
                <br />
                <span className="muted small">
                  contas {fmt(d.billsCum)} + dia a dia {fmt(d.varCum)} − ganhos fixos {fmt(d.incomeCum)} − saldo {fmt(g.available)} ={' '}
                  {fmt(d.need)}
                </span>
              </td>
              <td>
                {d.workDays ? (
                  <>
                    {fmt(Math.max(0, d.need))} ÷ {d.workDays} = {fmt(Math.max(0, d.perDay))}/dia
                  </>
                ) : (
                  'sem dia de trabalho'
                )}
              </td>
            </tr>
          ))}
          {row('Saldo do mês até ontem', fmt(g.balance))}
          {row('− Reserva de manutenção já separada no mês', fmt(g.reserveHeld))}
          {row('− Guardado nas reservas pessoais neste mês', fmt(g.personalHeld))}
          {row('= Saldo disponível', fmt(g.available), 'total')}
          {row(
            `Gastos do dia a dia previstos (média de ${g.variable.span || 0} dias, sem ${fuel}, manutenção e gastos pontuais)`,
            `${fmt(g.variable.perDay)}/dia`
          )}
          {row(`${w.fuel} por dia rodado (${pace.fuelFromData ? 'média dos últimos 30 dias' : 'sua referência'})`, fmt(pace.fuelPerDay))}
          {row(
            `Reserva de manutenção (${Math.round(pace.kmPerDay)} km/dia${pace.kmFromData ? '' : ', referência'} × ${perKm(g.maintRate)}/km)`,
            fmt(pace.maintPerDay)
          )}
          {row(`Mínima = maior valor por dia + ${fuel}`, fmt(g.levels.min), 'total')}
          {g.personal.plans
            .filter((x) => x.plan.perDay > 0)
            .map((x) => row(`${x.reserve.kind === 'objetivo' ? 'Objetivo' : 'Reserva'}: ${x.reserve.name}`, `${fmt(x.plan.perDay)}/dia`))}
          {row('Ideal = mínima + reserva de manutenção + reservas pessoais', fmt(g.levels.ideal), 'total')}
          {row('Dos sonhos = ideal + objetivos', fmt(g.levels.dream), 'total')}
        </tbody>
      </table>
      <p className="muted small">
        Folgas: {settings.days_off?.length ? settings.days_off.map((d) => WEEKDAYS[d]).join(', ') : 'nenhuma'}. Gastos pontuais fora da média (a partir de{' '}
        {fmt(g.variable.oneOffLimit)}):{' '}
        {g.variable.oneOff.length ? g.variable.oneOff.map((e) => `${e.description} (${fmt(e.amount)})`).join(', ') : 'nenhum'}.
        {ref > 0 && !pace.fromData && ` Sem dias rodados nos últimos 30 dias: usando sua referência de ${fmt(ref)}/dia.`}
        {g.noDueDay.length > 0 &&
          ` ${g.noDueDay.length} gasto(s) fixo(s) sem dia de vencimento foram considerados já pagos; cadastre o dia para a meta ficar mais precisa.`}
      </p>
    </div>
  );
}
