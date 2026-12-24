import { useMemo } from 'react';
import { fmt, parseISODate, toISODate } from '../lib/format.js';
import { addDays, maintenanceRatePerKm, monthDriverStats, WEEKDAYS } from '../lib/driver.js';
import { useData } from '../data/DataProvider.jsx';
import { useCar } from '../data/useCar.js';
import { useWords } from '../hooks/useAuth.jsx';
import { useNav } from '../nav/router.jsx';
import Icon, { IconTile } from '../nav/Icon.jsx';
import { ErrorState, Skeleton } from '../ui/States.jsx';
import Vehicle from '../components/home/Vehicle.jsx';
import PushPrompt from '../components/home/PushPrompt.jsx';
import GoalCalc from '../components/GoalCalc.jsx';

const dm = (iso) => parseISODate(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

// O aviso de conta mais importante: o que vai faltar (vermelho) vem antes do que só está vencendo
function mainAlert(alerts) {
  return [...alerts].sort((a, b) => (a.level === b.level ? (a.days ?? 99) - (b.days ?? 99) : a.level === 'danger' ? -1 : 1))[0];
}

function GoalExplain({ g, settings }) {
  const w = useWords();
  const lines = [
    {
      label: 'Contas e gastos do dia a dia',
      value: g.metaNet > 0 ? fmt(g.metaNet) : 'já cobertos',
      hint:
        g.metaNet > 0 && g.binding
          ? `o que falta até ${g.binding.date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, dividido por ${g.binding.workDays} dias de trabalho`
          : 'o seu saldo já paga as contas dos próximos 30 dias',
    },
    { label: w.fuel, value: fmt(g.pace.fuelPerDay), hint: 'média por dia rodado' },
    { label: `Manutenção ${w.ofVehicle}`, value: fmt(g.pace.maintPerDay), hint: `${w.maintItems.toLowerCase()}, pelo km` },
    { label: 'Reservas', value: fmt(g.personal.ideal), hint: 'emergência, IPVA, férias…' },
  ];
  return (
    <details className="explain">
      <summary>
        Entender minha meta
        <Icon name="down" size={18} />
      </summary>
      <ul className="explain-lines">
        {lines.map((l) => (
          <li key={l.label}>
            <span>
              {l.label}
              <small>{l.hint}</small>
            </span>
            <strong>{l.value}</strong>
          </li>
        ))}
        <li className="total">
          <span>Meta de hoje</span>
          <strong>{fmt(g.levels.ideal)}</strong>
        </li>
      </ul>
      {g.unrealistic && (
        <p className="small">
          Essa meta está acima do que você costuma faturar. Se não der, foque na mínima ({fmt(g.levels.min)}): ela paga as contas; as
          reservas ficam para os dias bons.
        </p>
      )}
      <details className="explain-full">
        <summary>
          Ver cálculo completo
          <Icon name="down" size={18} />
        </summary>
        <GoalCalc g={g} settings={settings} />
      </details>
    </details>
  );
}

/** Barra da meta desenhada como a estrada do logo, com uma placa na meta mínima. */
export function GoalRoad({ value, meta, min }) {
  const pct = meta > 0 ? Math.min(100, (value / meta) * 100) : 100;
  const minPct = meta > 0 ? Math.min(100, (min / meta) * 100) : 100;
  return (
    <div
      className="road"
      role="progressbar"
      aria-label="Faturamento de hoje em relação à meta"
      aria-valuemin={0}
      aria-valuemax={Math.round(meta)}
      aria-valuenow={Math.min(Math.round(value), Math.round(meta))}
      aria-valuetext={`${fmt(value)} de ${fmt(meta)}`}
    >
      <div className={`road-fill ${pct >= 100 ? 'done' : ''}`} style={{ transform: `translateX(${pct - 100}%)` }} />
      <span className="road-line" />
      {minPct < 99 && <span className={`road-min ${pct >= minPct ? 'hit' : ''}`} style={{ left: `${minPct}%` }} />}
    </div>
  );
}

function GoalCard({ g, car, settings, todayLog, openSheet }) {
  const w = useWords();
  const minHit = g.todayRevenue > 0 && g.todayRevenue >= g.levels.min - 0.005;
  const hasDream = g.personal.dream > 0;
  const nextDay = `${WEEKDAYS[g.nextDay.getDay()].toLowerCase()}, ${dm(toISODate(g.nextDay))}`;
  return (
    <section className="tile hero" aria-labelledby="meta-hoje">
      <figure className="hero-figure">
        <div className="hero-scene" data-tour="veiculo">
          <Vehicle state={car.state} color={settings.car_color} accessory={settings.car_accessory} moto={w.vehicle === 'moto'} />
        </div>
        <figcaption className="hero-mood">
          <Icon name={`mood-${car.state}`} size={20} />
          <span>
            <strong>{w.moods[car.state]}</strong>: {car.why}
          </span>
        </figcaption>
      </figure>
      <div className="hero-body">
        <h2 id="meta-hoje" className="hero-msg">
          {car.message}
        </h2>
        {car.state !== 'medium' && car.sub && !g.todayOff && <p className="hero-note">{car.sub}</p>}

        {g.todayOff ? (
          <p className="hero-amount" data-tour="meta">
            <strong>{fmt(g.meta)}</strong>
            <span>é a meta do próximo dia de trabalho ({nextDay})</span>
          </p>
        ) : (
          <div data-tour="meta">
            <p className="hero-amount">
              <strong>{fmt(g.todayRevenue)}</strong>
              <span>de {fmt(g.meta)}</span>
            </p>
            <GoalRoad value={g.todayRevenue} meta={g.meta} min={g.levels.min} />
            <dl className="hero-levels">
              <div>
                <dt>Mínima, paga as contas</dt>
                <dd>
                  {fmt(g.levels.min)}
                  {minHit && (
                    <span className="ok-text">
                      <Icon name="done" size={18} weight="fill" /> batida
                    </span>
                  )}
                </dd>
              </div>
              {hasDream && (
                <div>
                  <dt>Dos sonhos</dt>
                  <dd>{fmt(g.levels.dream)}</dd>
                </div>
              )}
            </dl>
          </div>
        )}

        <button type="button" className="btn primary xl block" onClick={() => openSheet({ type: 'dia' })}>
          <Icon name="plus" size={22} weight="bold" />
          {todayLog ? 'Somar ao dia' : 'Lançar meu dia'}
        </button>
        {todayLog && (
          <button type="button" className="btn ghost block hero-fix" onClick={() => openSheet({ type: 'dia', editLog: todayLog })}>
            <Icon name="edit" size={20} />
            Corrigir o dia de hoje
          </button>
        )}
        <GoalExplain g={g} settings={settings} />
      </div>
    </section>
  );
}

/** Dias sem lançamento da última semana: resolve todos de uma vez. */
function CatchUpCard({ pending, stats, openSheet }) {
  if (!pending.length) return null;
  const names = pending.map((iso) => parseISODate(iso).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''));
  const days = names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names.at(-1)}` : names[0];
  const last = stats?.streak?.pending?.at(-1); // o mais antigo que ainda salva a sequência
  return (
    <button type="button" className="tile status amber" onClick={() => openSheet({ type: 'em-dia' })}>
      <IconTile name="agenda" tone="amber" />
      <span className="status-text">
        <strong>{pending.length === 1 ? '1 dia sem lançar' : `${pending.length} dias sem lançar`}</strong>
        <span>
          {days[0].toUpperCase() + days.slice(1)}. {last ? `Lance até ${dm(toISODate(addDays(parseISODate(last), 2)))} para manter a sequência.` : 'Toque para colocar em dia.'}
        </span>
      </span>
      <Icon name="right" size={20} className="chev" />
    </button>
  );
}

function BillsStatus({ g, alerts, go }) {
  const alert = mainAlert(alerts);
  const hasBills = g.occurrences.some((o) => o.kind === 'expense');
  const tone = alert ? (alert.level === 'danger' ? 'red' : 'amber') : 'green';
  const title = alert ? (alert.level === 'danger' ? 'Atenção às contas' : 'Conta perto de vencer') : hasBills ? 'Contas cobertas' : 'Nenhuma conta a vencer';
  const text = alert ? alert.text : hasBills ? 'No ritmo atual, dá para pagar tudo dos próximos 30 dias.' : 'Cadastre suas contas para a meta ficar certa.';
  return (
    <button type="button" className={`tile status ${tone}`} onClick={() => go({ tela: 'contas', parte: alert || hasBills ? 'vencer' : 'fixos' })}>
      <IconTile name={alert ? 'alert' : hasBills ? 'done' : 'bills'} tone={tone} />
      <span className="status-text">
        <strong>{title}</strong>
        <span>{text}</span>
      </span>
      <Icon name="right" size={20} className="chev" />
    </button>
  );
}

function Streak({ stats, buddy }) {
  const streak = stats?.streak;
  if (!streak) return null;
  const next = stats.nextTier;
  return (
    <section className="tile streak" aria-label="Sequência de lançamentos">
      <div className="streak-top">
        <Icon name="flame" size={34} weight={streak.current > 0 ? 'fill' : 'duotone'} className={streak.current > 0 ? 'hot' : ''} />
        <p>
          <strong>
            {streak.current} {streak.current === 1 ? 'dia seguido' : 'dias seguidos'}
          </strong>
          <span>{streak.best > streak.current ? `Seu recorde é ${streak.best}` : streak.current > 0 ? 'É o seu recorde' : 'Lance hoje para começar'}</span>
        </p>
      </div>
      {next && (
        <>
          <div className="meter" aria-hidden="true">
            <div style={{ width: `${Math.min(100, (streak.current / next) * 100)}%` }} />
          </div>
          <p className="muted small">
            Com {next} dias seguidos você libera cor e acessório novos para {buddy === 'moto' ? 'a moto' : 'o carrinho'}.
          </p>
        </>
      )}
    </section>
  );
}

/** Início: sempre o dia de hoje. Meta, botão de lançar, situação das contas, lucro do mês e sequência. */
export default function Home() {
  const { goal, data, driver, alerts, todayLog, pending, year, month, loadError, retryLoad } = useData();
  const { go, openSheet } = useNav();
  const { settings, stats } = driver;
  const w = useWords();

  const car = useCar();
  const month$ = useMemo(
    () =>
      monthDriverStats({
        logs: driver.monthLogs,
        data,
        settings,
        maintRate: maintenanceRatePerKm(driver.maintItems),
        year,
        month,
      }),
    [driver.monthLogs, driver.maintItems, data, settings, year, month]
  );

  if (!goal || !car) {
    if (loadError)
      return (
        <ErrorState
          text="Não conseguimos falar com o servidor. Vamos tentar de novo sozinhos em alguns segundos."
          onRetry={retryLoad}
        />
      );
    return <Skeleton rows={3} tall />;
  }

  return (
    <div className="home-grid">
      <GoalCard g={goal} car={car} settings={settings} todayLog={todayLog} openSheet={openSheet} />
      <div className="home-side">
        <CatchUpCard pending={pending} stats={stats} openSheet={openSheet} />
        <BillsStatus g={goal} alerts={alerts} go={go} />
        <section className="tile profit-card" aria-labelledby="lucro-mes">
          <h2 id="lucro-mes" className="label">
            Lucro real do mês
          </h2>
          <strong className={`big ${month$.profit < 0 ? 'negative' : ''}`}>{fmt(month$.profit)}</strong>
          <p className="muted small">O que sobrou do faturamento depois de {w.fuel.toLowerCase()}, manutenção e custos {w.ofVehicle}.</p>
          <button type="button" className="btn soft" onClick={() => go({ tela: 'resultados', parte: 'resumo' })}>
            Ver detalhes
          </button>
        </section>
        <PushPrompt hasLaunch={Boolean(stats?.hasLaunch)} onOpenSettings={() => go({ tela: 'mais', item: 'avisos' })} />
        <Streak stats={stats} buddy={w.buddy} />
      </div>
    </div>
  );
}
