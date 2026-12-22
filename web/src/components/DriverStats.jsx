import { api } from '../api/client.js';
import { fmt, formatDay } from '../lib/format.js';
import { maintenanceRatePerKm, monthDriverStats } from '../lib/driver.js';
import { useToast } from '../hooks/useToast.jsx';

const money2 = (v) => (v == null ? '—' : fmt(v));
const num = (v, digits = 0) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: digits });

function Stat({ label, value, hint, tone }) {
  return (
    <div className={`stat ${tone || ''}`}>
      <span className="label">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

// Indicadores, lucro real e dias rodados do mês selecionado
export default function DriverStats({ logs, data, settings, maintItems, year, month, onDeleted }) {
  const toast = useToast();
  const maintRate = maintenanceRatePerKm(maintItems);
  const s = monthDriverStats({ logs, data, settings, maintRate, year, month });
  const prop = s.current ? ` (proporcional: ${s.elapsed} de ${s.N} dias)` : '';
  const needKm = 'lance o km do dia';
  const needHours = 'lance as horas do dia';

  const remove = async (log) => {
    if (!confirm(`Excluir o dia ${formatDay(log.date)} (${fmt(log.revenue)})?\nO ganho e o combustível desse registro também serão excluídos.`))
      return;
    try {
      await api.uber.removeDay(log.id);
      toast('Dia excluído.', 'ok');
      onDeleted();
    } catch (err) {
      toast('Erro ao excluir: ' + err.message, 'error');
    }
  };

  return (
    <section className="driver-stats">
      <h3 className="form-title">📈 Desempenho no mês</h3>
      <div className="stat-grid">
        <Stat label="Ganho por km" value={money2(s.revenuePerKm)} hint={s.revenuePerKm == null ? needKm : `${num(s.km)} km rodados`} />
        <Stat label="Custo por km" value={money2(s.costPerKm)} hint={s.costPerKm == null ? needKm : 'combustível, manutenção, carro'} />
        <Stat
          label="Lucro por km"
          value={money2(s.profitPerKm)}
          tone={s.profitPerKm != null && s.profitPerKm < 0 ? 'neg' : ''}
          hint={s.profitPerKm == null ? needKm : 'ganho − custo'}
        />
        <Stat label="Ganho por hora" value={money2(s.revenuePerHour)} hint={s.revenuePerHour == null ? needHours : `${num(s.hours, 1)} h trabalhadas`} />
        <Stat
          label="Lucro por hora"
          value={money2(s.profitPerHour)}
          tone={s.profitPerHour != null && s.profitPerHour < 0 ? 'neg' : ''}
          hint={s.profitPerHour == null ? needHours : 'já tirando os custos'}
        />
        <Stat
          label="Km sem passageiro"
          value={s.emptyShare == null ? '—' : `${num(s.emptyShare * 100)}%`}
          hint={s.emptyShare == null ? 'lance o km sem passageiro' : 'também gasta combustível'}
          tone={s.emptyShare != null && s.emptyShare > 0.4 ? 'neg' : ''}
        />
      </div>

      <details className="goal-details" open>
        <summary>💵 Lucro real do mês</summary>
        <table>
          <tbody>
            <tr>
              <td>Faturamento na Uber</td>
              <td>{fmt(s.revenue)}</td>
            </tr>
            <tr>
              <td>− Combustível</td>
              <td>{fmt(s.fuel)}</td>
            </tr>
            <tr>
              <td>
                − Reserva de manutenção ({num(s.km)} km × R$ {num(maintRate, 3)}/km)
              </td>
              <td>{fmt(s.maintenanceReserve)}</td>
            </tr>
            <tr>
              <td>− Depreciação do carro{prop}</td>
              <td>{fmt(s.depreciation)}</td>
            </tr>
            <tr>
              <td>− Parcela, aluguel e seguro (categoria Veículo){prop && s.vehicleFixed ? prop : ''}</td>
              <td>{fmt(s.vehicle)}</td>
            </tr>
            <tr className="total">
              <td>Lucro real</td>
              <td className={s.profit < 0 ? 'negative' : 'positive'}>{fmt(s.profit)}</td>
            </tr>
          </tbody>
        </table>
        <p className="muted small">
          Reserva de manutenção no mês: separado {fmt(s.maintenanceReserve)}, gasto em "Manutenção" {fmt(s.maintenanceSpent)}, saldo{' '}
          <strong className={s.maintenanceBalance < 0 ? 'negative' : ''}>{fmt(s.maintenanceBalance)}</strong>.
          {!maintItems.length && ' Cadastre os itens de manutenção nas configurações para calcular a reserva.'}
        </p>
      </details>

      <details className="goal-details">
        <summary>🗓️ Dias rodados ({logs.length})</summary>
        {logs.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dia</th>
                  <th>Faturou</th>
                  <th>Km</th>
                  <th>Sem pass.</th>
                  <th>Horas</th>
                  <th>R$/km</th>
                  <th>R$/h</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td>{l.date.slice(8, 10) + '/' + l.date.slice(5, 7)}</td>
                    <td>{fmt(l.revenue)}</td>
                    <td>{l.km_total != null ? num(l.km_total) : '—'}</td>
                    <td>{l.km_empty != null ? num(l.km_empty) : '—'}</td>
                    <td>{l.hours != null ? num(l.hours, 1) : '—'}</td>
                    <td>{Number(l.km_total) > 0 ? fmt(l.revenue / l.km_total) : '—'}</td>
                    <td>{Number(l.hours) > 0 ? fmt(l.revenue / l.hours) : '—'}</td>
                    <td>
                      <button className="icon-btn" title="Excluir dia" onClick={() => remove(l)}>
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted small">Nenhum dia registrado pelo formulário acima neste mês.</p>
        )}
      </details>
    </section>
  );
}
