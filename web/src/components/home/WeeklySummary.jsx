import { fmt, parseISODate } from '../../lib/format.js';
import { WEEKDAYS } from '../../lib/driver.js';
import { useWords } from '../../hooks/useAuth.jsx';
import Icon from '../../nav/Icon.jsx';

const dm = (iso) => parseISODate(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const dayName = (iso) => `${WEEKDAYS[parseISODate(iso).getDay()].toLowerCase()}, ${dm(iso)}`;

// Resumo semanal: lucro (faturamento − combustível − manutenção), melhor dia e comparação
export default function WeeklySummary({ weeks }) {
  const w = useWords();
  if (!weeks) return null;
  const { last, previous, current, change } = weeks;
  const diff = last.profit - previous.profit;
  const compared = change != null ? `${Math.abs(Math.round(change * 100))}%` : fmt(Math.abs(diff));

  return (
    <div className="weekly">
      <p className="label">
        Lucro de {dm(last.from)} a {dm(last.to)}
      </p>
      <strong className={`big ${last.profit < 0 ? 'negative' : ''}`}>{fmt(last.profit)}</strong>
      {previous.daysWorked > 0 && (
        <p className={`trend ${diff < 0 ? 'danger-text' : 'ok-text'}`}>
          <Icon name={diff < 0 ? 'down-trend' : 'up'} size={20} weight="bold" />
          {compared} {diff < 0 ? 'a menos' : 'a mais'} que na semana anterior ({fmt(previous.profit)})
        </p>
      )}
      <dl className="rows">
        <div>
          <dt>Dias rodados</dt>
          <dd>{last.daysWorked}</dd>
        </div>
        {last.bestDay && (
          <div>
            <dt>
              Melhor dia<small>{dayName(last.bestDay.day)}, faturou {fmt(last.bestDay.revenue)}</small>
            </dt>
            <dd>{fmt(last.bestDay.profit)}</dd>
          </div>
        )}
        <div>
          <dt>
            Esta semana até agora<small>{current.daysWorked} {current.daysWorked === 1 ? 'dia rodado' : 'dias rodados'}</small>
          </dt>
          <dd>{fmt(current.profit)}</dd>
        </div>
      </dl>
      <p className="muted small">Aqui o lucro é o faturamento {w.inApp} menos {w.fuel.toLowerCase()} e reserva de manutenção, sem as contas fixas.</p>
    </div>
  );
}
