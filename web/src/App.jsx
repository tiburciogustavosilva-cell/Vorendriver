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
import { AUTH_PATHS, isStandalone, navigate, usePath } from './nav/path.jsx';

const TITLES = {
  site: 'Voren Driver | Meta do dia, contas e lucro para motorista de app e motoboy',
  '/login': 'Entrar | Voren Driver',
  '/cadastro': 'Criar conta | Voren Driver',
  app: 'Voren Driver',
};

export default function App() {
  const { user } = useAuth();
  const path = usePath();
  const onAuthPage = AUTH_PATHS.includes(path);
  // Sem login: / é o site, /login e /cadastro a entrada. O app instalado abre direto na entrada.
  const page = user ? 'app' : onAuthPage ? path : isStandalone() ? '/login' : 'site';

  useEffect(() => {
    if (user !== undefined) document.title = TITLES[page];
  }, [user, page]);

  // Entrou (ou já estava logado e abriu /login): o app fica sempre em /
  useLayoutEffect(() => {
    if (user && onAuthPage) navigate('/', { replace: true });
  }, [user, onAuthPage]);

  if (user === undefined) return null; // verificando a sessão
  if (!user) return page === 'site' ? <Landing /> : <AuthScreen signup={page === '/cadastro'} />;
  if (onAuthPage) return null; // saindo de /login para /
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
