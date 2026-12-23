import { useAuth } from './hooks/useAuth.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import ProfessionScreen from './components/ProfessionScreen.jsx';
import { NavProvider } from './nav/router.jsx';
import { DataProvider } from './data/DataProvider.jsx';
import AppShell from './nav/AppShell.jsx';
import { BillingProvider, useBilling } from './hooks/useBilling.jsx';
import Paywall from './components/Subscription.jsx';

export default function App() {
  const { user } = useAuth();
  if (user === undefined) return null; // verificando a sessão
  if (!user) return <AuthScreen />;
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
