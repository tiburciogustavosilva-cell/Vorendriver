import { useEffect, useRef } from 'react';
import { useData } from '../data/DataProvider.jsx';
import { useAuth, useWords } from '../hooks/useAuth.jsx';
import { useNav } from './router.jsx';
import Icon from './Icon.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import LaunchSheet from '../launch/LaunchSheet.jsx';
import Tutorial from '../components/Tutorial.jsx';
import Home, { GoalRoad } from '../screens/Home.jsx';
import { fmt } from '../lib/format.js';
import Results from '../screens/Results.jsx';
import Bills from '../screens/Bills.jsx';
import More, { moreItems } from '../screens/More.jsx';

const ITEMS = [
  { id: 'inicio', label: 'Início', icon: 'home' },
  { id: 'resultados', label: 'Resultados', icon: 'results' },
  { id: 'lancar', label: 'Lançar', icon: 'plus' },
  { id: 'contas', label: 'Contas', icon: 'bills' },
  { id: 'mais', label: 'Mais', icon: 'more' },
];
const TITLES = { inicio: 'Hoje', resultados: 'Resultados', contas: 'Contas', mais: 'Mais' };

/** Fora do Início, a meta de hoje continua à vista no menu do computador. */
function TodayCard({ goal, onClick }) {
  return (
    <button type="button" className="side-today" onClick={onClick}>
      <span>Hoje</span>
      <strong>{fmt(goal.todayRevenue)}</strong>
      <small>de {fmt(goal.meta)}</small>
      <GoalRoad value={goal.todayRevenue} meta={goal.meta} min={goal.levels.min} />
    </button>
  );
}

function NavButtons({ nav, go, openSheet, badge, side }) {
  // No menu lateral o Lançar fica em cima, fora da contagem do destaque
  const spots = side ? ITEMS.filter((it) => it.id !== 'lancar') : ITEMS;
  const marker = <span key="marker" className="nav-marker" style={{ '--i': spots.findIndex((it) => it.id === nav.tela) }} aria-hidden="true" />;
  const buttons = ITEMS.map((it) => {
    if (it.id === 'lancar')
      return (
        <button key={it.id} type="button" className="nav-launch" data-tour="lancar" onClick={() => openSheet({ type: 'dia' })}>
          <span className="nav-launch-circle">
            <Icon name="plus" size={side ? 20 : 28} weight="bold" />
          </span>
          <span className="nav-label">{it.label}</span>
        </button>
      );
    const active = nav.tela === it.id;
    return (
      <button
        key={it.id}
        type="button"
        className={`nav-item ${active ? 'active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={() => go({ tela: it.id })}
      >
        <span className="nav-icon">
          <Icon name={it.icon} weight={active ? 'fill' : 'regular'} />
          {it.id === 'contas' && badge > 0 && (
            <span className="nav-badge" aria-label={`${badge} ${badge === 1 ? 'aviso' : 'avisos'}`}>
              {badge}
            </span>
          )}
        </span>
        <span className="nav-label">{it.label}</span>
      </button>
    );
  });
  return [marker, ...buttons];
}

/** Estrutura do app: cabeçalho, conteúdo, barra inferior (celular) ou menu lateral (computador) e o painel Lançar. */
export default function AppShell() {
  const { nav, go, openSheet } = useNav();
  const { alerts, goal } = useData();
  const { user, finishTutorial } = useAuth();
  const words = useWords();
  const headingRef = useRef();
  const first = useRef(true);
  const badge = alerts.filter((a) => a.level === 'danger').length;
  const moreItem = nav.tela === 'mais' ? moreItems(words).find((i) => i.id === nav.item) : null;

  // Leitor de tela: ao trocar de tela, o foco vai para o título
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // com um painel aberto, o foco é dele
    if (!nav.sheet) headingRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.tela, nav.parte, nav.item]);

  // Primeiro acesso: o tutorial abre sozinho quando os dados chegam. Ao fechar (de qualquer jeito), a conta fica marcada
  const tutorial = nav.sheet?.type === 'tutorial';
  const tutorialShown = useRef(false);
  useEffect(() => {
    if (tutorial) tutorialShown.current = true;
    else if (user.tutorial_seen || !goal || nav.sheet) return;
    else if (tutorialShown.current) finishTutorial().catch(() => {}); // sem internet: abre de novo no próximo acesso
    else openSheet({ type: 'tutorial' });
  }, [tutorial, user.tutorial_seen, goal, nav.sheet, finishTutorial, openSheet]);

  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const Screen = { inicio: Home, resultados: Results, contas: Bills, mais: More }[nav.tela];

  return (
    <div className="app">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <aside className="side-nav" aria-label="Menu principal">
        <div className="brand">
          <img src="/logo.svg" alt="Voren Driver" />
        </div>
        <nav>
          <NavButtons nav={nav} go={go} openSheet={openSheet} badge={badge} side />
          {nav.tela === 'mais' && (
            <ul className="side-sub">
              {moreItems(words).map((i) => (
                <li key={i.id}>
                  <button type="button" aria-current={nav.item === i.id ? 'page' : undefined} onClick={() => go({ tela: 'mais', item: i.id })}>
                    {i.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
        <div className="side-foot">
          {goal && !goal.todayOff && nav.tela !== 'inicio' && <TodayCard goal={goal} onClick={() => go({ tela: 'inicio' })} />}
        <button type="button" className="nav-item side-help" onClick={() => openSheet({ type: 'tutorial' })}>
          <Icon name="help" />
          <span className="nav-label">Tutorial</span>
        </button>
        </div>
      </aside>

      <div className="app-body">
        <header className={`app-header ${nav.tela === 'inicio' ? 'home' : ''}`}>
          {moreItem ? (
            <button type="button" className="icon-btn" onClick={() => window.history.back()} aria-label="Voltar para Mais">
              <Icon name="left" />
            </button>
          ) : null}
          <div>
            <h1 tabIndex={-1} ref={headingRef}>
              {moreItem ? moreItem.label : TITLES[nav.tela]}
            </h1>
            {nav.tela === 'inicio' && <p className="header-date">{today}</p>}
          </div>
        </header>

        <main id="conteudo" className={`app-main ${nav.tela === 'mais' ? 'narrow' : ''}`}>
          <ErrorBoundary resetKey={`${nav.tela}-${nav.parte}-${nav.item}`}>
            <Screen />
          </ErrorBoundary>
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Menu principal">
        <NavButtons nav={nav} go={go} openSheet={openSheet} badge={badge} />
      </nav>

      {tutorial && <Tutorial />}
      {nav.sheet && !tutorial && (
        <ErrorBoundary resetKey={JSON.stringify(nav.sheet.type)}>
          <LaunchSheet key={nav.sheet.editLog?.id || nav.sheet.editItem?.id || nav.sheet.type} sheet={nav.sheet} />
        </ErrorBoundary>
      )}
    </div>
  );
}
