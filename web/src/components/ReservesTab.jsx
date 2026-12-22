import { fmt, parseISODate, sum } from '../lib/format.js';
import { addDays, countWorkDays, startOfDay } from '../lib/driver.js';
import { HORIZON_DAYS } from '../lib/uberGoal.js';
import { reserveKind, reservesPerDay } from '../lib/reserves.js';
import Icon, { IconTile } from '../nav/Icon.jsx';
import { useNav } from '../nav/router.jsx';
import { EmptyState } from '../ui/States.jsx';

const dateBR = (iso) => parseISODate(iso).toLocaleDateString('pt-BR');

function planText(reserve, plan) {
  if (plan.done) return 'Meta atingida!';
  if (plan.mode === 'monthly') {
    const left = plan.monthsLeft != null ? `, faltam ${fmt(plan.remaining)} (uns ${plan.monthsLeft} ${plan.monthsLeft === 1 ? 'mês' : 'meses'})` : '';
    return `${fmt(plan.perMonth)} por mês${left}`;
  }
  return `Faltam ${fmt(plan.remaining)} até ${dateBR(reserve.target_date)}${plan.late ? ' (a data já passou)' : ''}`;
}

function ReserveCard({ reserve, plan }) {
  const { openSheet } = useNav();
  return (
    <section className="tile reserve" aria-label={reserve.name}>
      <button type="button" className="item" onClick={() => openSheet({ type: 'reserva', editItem: reserve })}>
        <IconTile name={reserveKind(reserve.kind).icon} tone={plan.done ? 'green' : 'blue'} />
        <span className="item-main">
          <strong>{reserve.name}</strong>
          <small>{reserve.kind === 'objetivo' ? 'entra na meta dos sonhos' : 'entra na meta ideal'}</small>
        </span>
        <Icon name="edit" size={20} className="chev" />
      </button>
      <p className="reserve-saved">
        <strong>{fmt(plan.saved)}</strong>
        {plan.target != null && <span>de {fmt(plan.target)}</span>}
      </p>
      {plan.progress != null && (
        <div className="meter" role="progressbar" aria-label="Quanto já foi guardado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(plan.progress * 100)}>
          <div className={plan.done ? 'done' : ''} style={{ width: `${(plan.progress * 100).toFixed(1)}%` }} />
        </div>
      )}
      <p className={plan.done ? 'ok-text' : 'muted small'}>
        {planText(reserve, plan)}
        {!plan.done && (
          <>
            . Dá <strong>{fmt(plan.perDay)}</strong> por dia de trabalho.
          </>
        )}
      </p>
      <div className="reserve-actions">
        <button type="button" className="btn soft" onClick={() => openSheet({ type: 'guardar', editItem: reserve })}>
          Guardar
        </button>
        <button type="button" className="btn ghost" disabled={plan.saved <= 0} onClick={() => openSheet({ type: 'usar', editItem: reserve })}>
          Usar
        </button>
      </div>
    </section>
  );
}

export default function ReservesTab({ driver, goal }) {
  const { openSheet } = useNav();
  const today = startOfDay(new Date());
  const daysOff = goal?.daysOff || driver.settings.days_off || [];
  const workDays30 = goal ? goal.workDaysHorizon : countWorkDays(today, addDays(today, HORIZON_DAYS - 1), daysOff);
  const { ideal, dream, plans } = reservesPerDay(driver.reserves, today, daysOff, workDays30);
  const add = () => openSheet({ type: 'reserva' });

  if (!plans.length)
    return (
      <div className="tile">
        <EmptyState
          title="Nenhuma reserva ainda"
          text="Comece pela de emergência. Cada reserva vira um valor por dia na sua meta."
          action="Criar reserva"
          onAction={add}
        />
      </div>
    );

  return (
    <>
      <section className="tile balance" aria-labelledby="guardado">
        <header className="tile-head">
          <div>
            <h2 id="guardado" className="label">
              Total guardado
            </h2>
            <strong className="huge">{fmt(sum(driver.reserves.map((r) => ({ amount: r.saved }))))}</strong>
          </div>
          <button type="button" className="btn soft" onClick={add}>
            <Icon name="plus" size={20} weight="bold" />
            Nova
          </button>
        </header>
        <dl className="rows">
          <div>
            <dt>Entra na meta ideal</dt>
            <dd>{fmt(ideal)}/dia</dd>
          </div>
          <div>
            <dt>Entra na meta dos sonhos</dt>
            <dd>{fmt(dream)}/dia</dd>
          </div>
        </dl>
      </section>
      <div className="reserve-grid">
        {plans.map(({ reserve, plan }) => (
          <ReserveCard key={reserve.id} reserve={reserve} plan={plan} />
        ))}
      </div>
      <p className="muted small">O que você guarda sai do saldo disponível para as contas. O que você usa volta para ele.</p>
    </>
  );
}
