import { useAuth } from './hooks/useAuth.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import ProfessionScreen from './components/ProfessionScreen.jsx';
import { NavProvider } from './nav/router.jsx';
import { DataProvider } from './data/DataProvider.jsx';
import AppShell from './nav/AppShell.jsx';

export default function App() {
  const { user } = useAuth();
  if (user === undefined) return null; // verificando a sessão
  if (!user) return <AuthScreen />;
  if (!user.profession) return <ProfessionScreen />; // conta nova ou antiga que ainda não escolheu
  // key: ao trocar de usuário, todo o estado da tela é recriado do zero
  return (
    <NavProvider key={user.id}>
      <DataProvider>
        <AppShell />
      </DataProvider>
    </NavProvider>
  );
}
