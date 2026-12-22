import { useMemo } from 'react';
import { fmt, parseISODate, toISODate } from '../lib/format.js';
import { addDays, maintenanceRatePerKm, monthDriverStats, WEEKDAYS } from '../lib/driver.js';
import { computeCarState } from '../lib/carState.js';
import { useData } from '../data/DataProvider.jsx';
import { useNav } from '../nav/router.jsx';
import Icon from '../nav/Icon.jsx';
import CarSvg from '../components/home/CarSvg.jsx';
import PushPrompt from '../components/home/PushPrompt.jsx';
import GoalCalc from '../components/GoalCalc.jsx';

const dm = (iso) => parseISODate(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

// O aviso de conta mais importante: o que vai faltar (vermelho) vem antes do que só está vencendo
function mainAlert(alerts) {
  return [...alerts].sort((a, b) => (a.level === b.level ? (a.days ?? 99) - (b.days ?? 99) : a.level === 'danger' ? -1 : 1))[0];
}

function GoalExplain({ g, settings }) {
  const lines = [
    {
      label: 'Contas e gastos do dia a dia',
      value: g.metaNet > 0 ? fmt(g.metaNet) : 'já cobertos',
      hint:
        g.metaNet > 0 && g.binding
          ? `o que falta até ${g.binding.date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, dividido por ${g.binding.workDays} dias de trabalho`
          : 'o seu saldo já paga as contas dos próximos 30 dias',
    },
    { label: 'Combustível', value: fmt(g.pace.fuelPerDay), hint: 'média por dia rodado' },
    { label: 'Manutenção do carro', value: fmt(g.pace.maintPerDay), hint: 'pneus, óleo e freios, pelo km' },
    { label: 'Reservas', value: fmt(g.personal.ideal), hint: 'emergência, IPVA, férias…' },
  ];
  return (
    <details className="explain">
      <summary>Entender minha meta</summary>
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
        <summary>Ver cálculo completo</summary>
        <GoalCalc g={g} settings={settings} />
      </details>
    </details>
  );
}

function GoalCard({ g, car, settings }) {
  const pct = g.meta > 0 ? Math.min(100, (g.todayRevenue / g.meta) * 100) : 100;
  const minHit = g.todayRevenue > 0 && g.todayRevenue >= g.levels.min - 0.005;
  const hasDream = g.personal.dream > 0;
  const nextDay = `${WEEKDAYS[g.nextDay.getDay()].toLowerCase()}, ${g.nextDay.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
  return (
    <section className={`tile hero state-${car.state}`} aria-labelledby="meta-hoje">
      <div className="hero-top">
        <CarSvg state={car.state} color={settings.car_color} accessory={settings.car_accessory} title={`Carrinho: ${car.title}`} />
        <h2 id="meta-hoje" className="hero-msg">
          {car.message}
        </h2>
      </div>

      {g.todayOff ? (
        <p className="hero-sub">
          Meta do próximo dia de trabalho ({nextDay}): <strong>{fmt(g.meta)}</strong>
        </p>
      ) : (
        <>
          <div
            className="progress"
            role="progressbar"
            aria-label="Faturamento de hoje em relação à meta"
            aria-valuemin={0}
            aria-valuemax={Math.round(g.meta)}
            aria-valuenow={Math.round(g.todayRevenue)}
          >
            <div style={{ width: `${pct}%` }} className={pct >= 100 ? 'done' : ''} />
          </div>
          <p className="hero-amounts">
            <strong>{fmt(g.todayRevenue)}</strong> de {fmt(g.meta)}
          </p>
          <p className="hero-sub">
            Mínima para pagar as contas: <strong>{fmt(g.levels.min)}</strong>
            {minHit && <span className="ok-text"> · batida ✓</span>}
            {hasDream && (
              <>
                <br />
                Meta dos sonhos: <strong>{fmt(g.levels.dream)}</strong>
              </>
            )}
          </p>
        </>
      )}
      {car.state !== 'medium' && car.sub && <p className="hero-note">{car.sub}</p>}
      <GoalExplain g={g} settings={settings} />
    </section>
  );
}

function BillsStatus({ g, alerts, go }) {
  const alert = mainAlert(alerts);
  const hasBills = g.occurrences.some((o) => o.kind === 'expense');
  if (alert)
    return (
      <section className={`tile status ${alert.level}`} aria-label="Situação das contas">
        <Icon name="alert" />
        <p>
          <strong>{alert.level === 'danger' ? 'Atenção: ' : 'Conta perto: '}</strong>
          {alert.text}
        </p>
        <button type="button" className="link-btn" onClick={() => go({ tela: 'contas', parte: 'vencer' })}>
          Ver contas
        </button>
      </section>
    );
  return (
    <section className="tile status ok" aria-label="Situação das contas">
      <Icon name="check" />
      <p>{hasBills ? 'Contas cobertas no ritmo atual.' : 'Nenhuma conta com vencimento nos próximos 30 dias.'}</p>
      <button
        type="button"
        className="link-btn"
        onClick={() => go(hasBills ? { tela: 'contas', parte: 'vencer' } : { tela: 'contas', parte: 'fixos' })}
      >
        {hasBills ? 'Ver contas' : 'Cadastrar contas'}
      </button>
    </section>
  );
}

function Streak({ streak }) {
  if (!streak) return null;
  const last = streak.pending?.length ? streak.pending.at(-1) : null;
  let text;
  if (streak.current > 0)
    text = (
      <>
        🔥 <strong>{streak.current}</strong> {streak.current === 1 ? 'dia seguido' : 'dias seguidos'} com lançamento
        {streak.best > streak.current && <span className="muted"> · recorde {streak.best}</span>}
      </>
    );
  else if (streak.best > 0) text = `Lance hoje para começar uma nova sequência (seu recorde é ${streak.best}).`;
  else text = 'Lance o primeiro dia para começar sua sequência.';
  return (
    <div className="streak-line">
      <p>{text}</p>
      {last && (
        <p className="muted small">
          Faltou lançar {dm(last)}? Dá tempo até {dm(toISODate(addDays(parseISODate(last), 2)))} sem perder a sequência.
        </p>
      )}
    </div>
  );
}

/** Início: sempre o dia de hoje. Meta, botão de lançar, situação das contas, lucro do mês e sequência. */
export default function Home() {
  const { goal, data, driver, alerts, todayLog, year, month } = useData();
  const { go, openSheet } = useNav();
  const { settings, stats } = driver;

  const car = useMemo(
    () =>
      goal &&
      computeCarState({
        goal,
        data,
        recent: driver.recent,
        monthLogs: driver.monthLogs,
        maintItems: driver.maintItems,
        hasHistory: Boolean(stats?.hasLaunch),
      }),
    [goal, data, driver.recent, driver.monthLogs, driver.maintItems, stats?.hasLaunch]
  );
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

  if (!goal || !car)
    return (
      <div className="app-screen home-screen" aria-busy="true">
        <div className="tile skeleton hero-skeleton" />
        <div className="tile skeleton" />
        <p className="sr-only">Carregando sua meta…</p>
      </div>
    );

  return (
    <div className="app-screen home-screen">
      <GoalCard g={goal} car={car} settings={settings} />

      <button
        type="button"
        className="btn primary block xl launch-cta"
        onClick={() => openSheet(todayLog ? { type: 'dia', editLog: todayLog } : { type: 'dia' })}
      >
        <Icon name={todayLog ? 'edit' : 'plus'} />
        {todayLog ? 'Editar dia de hoje' : 'Lançar meu dia'}
      </button>

      <BillsStatus g={goal} alerts={alerts} go={go} />

      <section className="tile profit-card" aria-labelledby="lucro-mes">
        <div>
          <h2 id="lucro-mes" className="card-label">
            Lucro real do mês
          </h2>
          <strong className={`big ${month$.profit < 0 ? 'negative' : ''}`}>{fmt(month$.profit)}</strong>
          <p className="muted small">faturamento − combustível − manutenção − custos do carro</p>
        </div>
        <button type="button" className="link-btn" onClick={() => go({ tela: 'resultados', parte: 'resumo' })}>
          Ver detalhes
        </button>
      </section>

      <PushPrompt hasLaunch={Boolean(stats?.hasLaunch)} onOpenSettings={() => go({ tela: 'mais', item: 'avisos' })} />

      <Streak streak={stats?.streak} />
    </div>
  );
}
