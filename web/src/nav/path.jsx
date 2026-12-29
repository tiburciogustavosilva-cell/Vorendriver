import { useSyncExternalStore } from 'react';

/**
 * / é o site (para todos), /login e /cadastro a entrada e /painel o app.
 * Dentro do app a navegação continua em ?tela=… (nav/router.jsx), sempre em /painel.
 */
export const AUTH_PATHS = ['/login', '/cadastro'];
export const APP_PATH = '/painel';

/** Link antigo do app em / (notificação já recebida, favorito, atalho do app instalado). */
export const isOldAppLink = (search) => /[?&](tela|parte|item|foco|lancar|tab|view)=/.test(search);

// Abriu /painel sem login: guarda o endereço para voltar a ele depois de entrar
const NEXT_KEY = 'voren:depois-do-login';
export const rememberNext = (url) => sessionStorage.setItem(NEXT_KEY, url);
export function takeNext() {
  const url = sessionStorage.getItem(NEXT_KEY);
  sessionStorage.removeItem(NEXT_KEY);
  return url?.startsWith(APP_PATH) ? url : APP_PATH;
}

const EVENT = 'voren:path';
const subscribe = (cb) => {
  window.addEventListener('popstate', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('popstate', cb);
    window.removeEventListener(EVENT, cb);
  };
};

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);

export function navigate(to, { replace = false } = {}) {
  if (replace) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  window.dispatchEvent(new Event(EVENT));
  if (!to.includes('#')) window.scrollTo(0, 0);
}

/** Link de verdade (o Google segue o href), mas sem recarregar a página. */
export function Link({ to, onClick, ...rest }) {
  const handle = (e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={handle} {...rest} />;
}

/** App instalado na tela inicial: abre direto no login, sem o site. */
export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
