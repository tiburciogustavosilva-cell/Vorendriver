import { useState } from 'react';
import { toISODate } from '../lib/format.js';
import { customError, customPeriod, periodKey, periodLabel, periodOf, shiftPeriod } from '../lib/period.js';
import Icon from '../nav/Icon.jsx';
import { Field } from '../ui/Field.jsx';

const KINDS = [
  { id: 'mes', label: 'Este mês' },
  { id: 'tri', label: '3 meses' },
  { id: 'ano', label: 'Ano' },
  { id: 'datas', label: 'Personalizado' },
];
const STEP = { mes: ['Mês anterior', 'Próximo mês'], tri: ['3 meses anteriores', 'Próximos 3 meses'], ano: ['Ano anterior', 'Próximo ano'] };

/** Datas de início e fim: o resultado muda assim que as duas forem válidas */
function CustomDates({ period, onChange }) {
  const [dates, setDates] = useState({ start: toISODate(period.start), end: toISODate(period.end) });
  const error = customError(dates.start, dates.end);
  const set = (field) => (e) => {
    const next = { ...dates, [field]: e.target.value };
    setDates(next);
    if (!customError(next.start, next.end)) onChange(customPeriod(next.start, next.end));
  };
  const today = toISODate(new Date());
  return (
    <div className="period-dates">
      <Field label="De">{(a) => <input {...a} type="date" max={today} value={dates.start} onChange={set('start')} />}</Field>
      <Field label="Até">{(a) => <input {...a} type="date" max={today} value={dates.end} onChange={set('end')} />}</Field>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Escolha do período de Resultados. As setas andam um mês, 3 meses ou um ano por vez. */
export default function PeriodPicker({ period, onChange }) {
  const { kind } = period;
  const now = new Date();
  // "Este mês" só fica marcado no mês atual; num mês antigo, tocar nele volta para o atual
  const isOn = (id) => kind === id && (id !== 'mes' || periodKey(period) === periodKey(periodOf('mes', now)));
  const choose = (id) => {
    if (id !== 'datas') return onChange(periodOf(id, now));
    if (kind === 'datas') return;
    // começa com o que já está na tela, até hoje
    const start = toISODate(period.start);
    const today = toISODate(now);
    const end = toISODate(period.end) < today ? toISODate(period.end) : today;
    onChange(start <= end ? customPeriod(start, end) : customPeriod(toISODate(periodOf('mes', now).start), today));
  };
  const [prev, next] = STEP[kind] || [];
  return (
    <div className="period">
      <div className="filters" role="group" aria-label="Período">
        {KINDS.map((k) => (
          <button key={k.id} type="button" aria-pressed={isOn(k.id)} className={isOn(k.id) ? 'on' : ''} onClick={() => choose(k.id)}>
            {k.label}
          </button>
        ))}
      </div>
      {kind === 'datas' ? (
        <CustomDates period={period} onChange={onChange} />
      ) : (
        <div className="month-picker" role="group" aria-label="Mudar período">
          <button type="button" className="icon-btn" onClick={() => onChange(shiftPeriod(period, -1))} aria-label={prev}>
            <Icon name="left" />
          </button>
          <strong aria-live="polite">{periodLabel(period)}</strong>
          <button type="button" className="icon-btn" onClick={() => onChange(shiftPeriod(period, 1))} aria-label={next} disabled={kind !== 'mes' && period.end >= now}>
            <Icon name="right" />
          </button>
        </div>
      )}
    </div>
  );
}
