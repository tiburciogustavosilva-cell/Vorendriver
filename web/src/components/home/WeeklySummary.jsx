import { fmt, parseISODate } from '../../lib/format.js';
import { WEEKDAYS } from '../../lib/driver.js';

const dm = (iso) => parseISODate(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const dayName = (iso) => `${WEEKDAYS[parseISODate(iso).getDay()].toLowerCase()}, ${dm(iso)}`;

// Resumo semanal: lucro na Uber (faturamento − combustível − manutenção), melhor dia e comparação
export default function WeeklySummary({ weeks }) {
  if (!weeks) return null;
  const { last, previous, current, change } = weeks;
  const diff = last.profit - previous.profit;

  return (
    <div className="weekly">
      <div className="stat-grid">
        <div className="stat">
          <span className="label">
            Semana passada ({dm(last.from)} a {dm(last.to)})
          </span>
          <strong className={last.profit < 0 ? 'negative' : ''}>{fmt(last.profit)}</strong>
          <span className="hint">
            lucro em {last.daysWorked} {last.daysWorked === 1 ? 'dia rodado' : 'dias rodados'}
          </span>
        </div>
        <div className="stat">
          <span className="label">Melhor dia</span>
          <strong>{last.bestDay ? fmt(last.bestDay.profit) : '—'}</strong>
          <span className="hint">{last.bestDay ? `${dayName(last.bestDay.day)} · faturou ${fmt(last.bestDay.revenue)}` : 'sem dias rodados'}</span>
        </div>
        <div className={`stat ${diff < 0 && previous.daysWorked ? 'neg' : ''}`}>
          <span className="label">Comparado à semana anterior</span>
          <strong>
            {!previous.daysWorked ? '—' : change != null ? `${change >= 0 ? '+' : ''}${Math.round(change * 100)}%` : `${diff >= 0 ? '+' : '−'} ${fmt(Math.abs(diff))}`}
          </strong>
          <span className="hint">
            {previous.daysWorked ? `${diff >= 0 ? '+' : '−'} ${fmt(Math.abs(diff))} (antes: ${fmt(previous.profit)})` : 'sem dados da semana anterior'}
          </span>
        </div>
      </div>
      <p className="muted small">
        Esta semana até agora: {fmt(current.profit)} de lucro em {current.daysWorked} {current.daysWorked === 1 ? 'dia' : 'dias'}. Lucro aqui =
        faturamento na Uber − combustível − reserva de manutenção (sem contas fixas).
      </p>
    </div>
  );
}
