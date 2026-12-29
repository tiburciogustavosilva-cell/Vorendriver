import { useEffect, useLayoutEffect } from 'react';
import { useAuth } from './hooks/useAuth.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import ProfessionScreen from './components/ProfessionScreen.jsx';
import { NavProvider } from './nav/router.jsx';
import { DataProvider } from './data/DataProvider.jsx';
import AppShell from './nav/AppShell.jsx';
import { BillingProvider, useBilling } from './hooks/useBilling.jsx';
import Paywall from './components/Subscription.jsx';
import Landing from './landing/Landing.jsx';
import { APP_PATH, AUTH_PATHS, isOldAppLink, isStandalone, navigate, rememberNext, takeNext, usePath } from './nav/path.jsx';

const TITLES = {
  site: 'Voren Driver | Meta do dia, contas e lucro para motorista de app e motoboy',
  '/login': 'Entrar | Voren Driver',
  '/cadastro': 'Criar conta | Voren Driver',
  app: 'Voren Driver',
};

/**
 * /         site (com ou sem login)
 * /login    entrar, /cadastro criar conta (com login: vai para o painel)
 * /painel   o app (sem login: vai para /login e volta depois de entrar)
 */
export default function App() {
  const { user } = useAuth();
  const path = usePath();
  const onAuthPage = AUTH_PATHS.includes(path);
  const page = path === APP_PATH ? 'app' : onAuthPage ? path : 'site';

  // Endereço que precisa ir para outro lugar (o desvio acontece no efeito abaixo)
  let redirect = null;
  if (path === '/' && (isOldAppLink(window.location.search) || isStandalone())) redirect = 'painel'; // link antigo ou app instalado
  else if (user && onAuthPage) redirect = 'depois-do-login';
  else if (user === null && page === 'app') redirect = 'login';

  useLayoutEffect(() => {
    if (redirect === 'painel') navigate(APP_PATH + window.location.search, { replace: true });
    else if (redirect === 'depois-do-login') navigate(takeNext(), { replace: true });
    else if (redirect === 'login') {
      rememberNext(window.location.pathname + window.location.search);
      navigate('/login', { replace: true });
    }
  }, [redirect]);

  useEffect(() => {
    document.title = TITLES[page];
  }, [page]);

  if (redirect) return null;
  if (page === 'site') return <Landing user={user} />; // não espera a sessão: o site aparece na hora
  if (user === undefined) return null; // verificando a sessão
  if (onAuthPage) return <AuthScreen signup={path === '/cadastro'} />;
  if (!user.profession) return <ProfessionScreen />; // conta nova ou antiga que ainda não escolheu
  // key: ao trocar de usuário, todo o estado da tela é recriado do zero
  return (
    <BillingProvider key={user.id}>
      <SubscriptionGate>
        <NavProvider>
          <DataProvider>
            <AppShell />
          </DataProvider>
        </NavProvider>
      </SubscriptionGate>
    </BillingProvider>
  );
}

/** Teste grátis acabou ou assinatura vencida: mostra a tela de assinar no lugar do app. */
function SubscriptionGate({ children }) {
  const { billing } = useBilling();
  if (billing === undefined) return null; // verificando a assinatura
  if (billing?.access.status === 'blocked') return <Paywall />;
  return children;
}
