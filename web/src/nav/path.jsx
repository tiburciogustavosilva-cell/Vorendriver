import { useSyncExternalStore } from 'react';

/**
 * Páginas fora do app (sem login): / (site), /login e /cadastro.
 * Dentro do app a navegação continua em ?tela=… (nav/router.jsx), sempre no caminho /.
 */
export const AUTH_PATHS = ['/login', '/cadastro'];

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
