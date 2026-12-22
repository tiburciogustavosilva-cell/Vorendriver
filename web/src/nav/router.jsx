import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

/**
 * Navegação sem biblioteca: a tela fica no endereço (?tela=…&parte=…) e cada tela ou painel aberto
 * vira um passo no histórico. Assim o botão Voltar do celular fecha o painel ou volta à tela anterior.
 */
export const SCREENS = ['inicio', 'resultados', 'contas', 'mais'];
const DEFAULT_PART = { resultados: 'resumo', contas: 'vencer', mais: null, inicio: null };
const HOME = { tela: 'inicio', parte: null, item: null, foco: null, sheet: null };

// Links antigos (?tab=…&view=…) das notificações e de favoritos
const LEGACY = {
  uber: { tela: 'inicio' },
  bills: { tela: 'contas', parte: 'vencer' },
  reserves: { tela: 'contas', parte: 'reservas' },
  fixed: { tela: 'contas', parte: 'fixos' },
  'fixed-income': { tela: 'contas', parte: 'fixos' },
  daily: { tela: 'resultados', parte: 'lancamentos' },
  income: { tela: 'resultados', parte: 'lancamentos' },
  reports: { tela: 'resultados', parte: 'graficos' },
  simulator: { tela: 'mais', item: 'simulador' },
};

export function normalize(nav) {
  const tela = SCREENS.includes(nav?.tela) ? nav.tela : 'inicio';
  return {
    tela,
    parte: nav?.parte || DEFAULT_PART[tela],
    item: tela === 'mais' ? nav?.item || null : null,
    foco: nav?.foco || null,
    sheet: nav?.sheet || null,
  };
}

export function parseSearch(search) {
  const p = new URLSearchParams(search);
  if (p.has('tab')) {
    const base = LEGACY[p.get('tab')] || {};
    // Notificação do resumo semanal: abre o resumo em Resultados
    if (p.get('view') === 'semana') return normalize({ tela: 'resultados', parte: 'resumo', foco: 'semana' });
    return normalize(base);
  }
  return normalize({
    tela: p.get('tela'),
    parte: p.get('parte'),
    item: p.get('item'),
    foco: p.get('foco'),
    sheet: p.get('lancar') ? { type: p.get('lancar') } : null,
  });
}

export function toSearch(nav) {
  const p = new URLSearchParams();
  if (nav.tela !== 'inicio') p.set('tela', nav.tela);
  if (nav.parte && nav.parte !== DEFAULT_PART[nav.tela]) p.set('parte', nav.parte);
  if (nav.item) p.set('item', nav.item);
  if (nav.foco) p.set('foco', nav.foco);
  if (nav.sheet) p.set('lancar', nav.sheet.type || 'dia');
  const s = p.toString();
  return s ? `?${s}` : window.location.pathname;
}

const same = (a, b) => a.tela === b.tela && a.parte === b.parte && a.item === b.item;

const NavContext = createContext(null);

export function NavProvider({ children }) {
  const [nav, setNav] = useState(() => parseSearch(window.location.search));
  const navRef = useRef(nav);
  navRef.current = nav;
  const afterPop = useRef([]); // ações que esperam o "voltar" terminar

  const push = useCallback((next, replace = false) => {
    const n = normalize(next);
    const state = { nav: n };
    if (replace) window.history.replaceState(state, '', toSearch(n));
    else window.history.pushState(state, '', toSearch(n));
    setNav(n);
    window.scrollTo(0, 0);
  }, []);

  // Fecha o painel aberto (pelo histórico, para o Voltar continuar coerente) e depois executa "then"
  const closeSheet = useCallback((then) => {
    if (window.history.state?.nav?.sheet) {
      if (then) afterPop.current.push(then);
      window.history.back();
    } else {
      setNav((n) => ({ ...n, sheet: null }));
      then?.();
    }
  }, []);

  const go = useCallback(
    (to) => {
      const run = () => {
        const cur = navRef.current;
        const next = normalize({ ...to, sheet: null });
        if (same(cur, next) && !cur.sheet) {
          // Mesma tela: só atualiza o foco (ex.: rolar até o resumo da semana)
          if (next.foco !== cur.foco) push(next, true);
          return;
        }
        push(next);
      };
      if (navRef.current.sheet) closeSheet(run);
      else run();
    },
    [push, closeSheet]
  );

  const openSheet = useCallback((sheet) => {
    const n = { ...navRef.current, sheet };
    window.history.pushState({ nav: n }, '', toSearch(n));
    setNav(n);
  }, []);

  // Troca a tela atrás do painel aberto, sem criar passo no histórico (usado pelo tutorial)
  const goBehind = useCallback((to) => push({ ...to, sheet: navRef.current.sheet }, true), [push]);

  useEffect(() => {
    // Abrindo direto numa tela (link de notificação): coloca o Início por baixo, para o Voltar levar até ele
    const start = parseSearch(window.location.search);
    if (start.tela !== 'inicio' || start.sheet) {
      window.history.replaceState({ nav: HOME }, '', window.location.pathname);
      window.history.pushState({ nav: start }, '', toSearch(start));
    } else {
      window.history.replaceState({ nav: start }, '', toSearch(start));
    }

    const onPop = (e) => {
      setNav(normalize(e.state?.nav || parseSearch(window.location.search)));
      const queued = afterPop.current.splice(0);
      queued.forEach((fn) => setTimeout(fn, 0));
    };
    // Toque numa notificação com o app já aberto: o service worker manda o link
    const onMessage = (e) => {
      if (e.data?.type !== 'navigate') return;
      const url = new URL(e.data.url, window.location.origin);
      const to = parseSearch(url.search);
      if (!to.sheet) go(to);
      else if (!navRef.current.sheet) openSheet(to.sheet); // com um painel já aberto, não interrompe quem está digitando
    };
    window.addEventListener('popstate', onPop);
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('popstate', onPop);
      navigator.serviceWorker?.removeEventListener('message', onMessage);
    };
  }, [go, openSheet]);

  return <NavContext.Provider value={{ nav, go, goBehind, openSheet, closeSheet }}>{children}</NavContext.Provider>;
}

export const useNav = () => useContext(NavContext);
