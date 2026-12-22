import { useAuth } from '../hooks/useAuth.jsx';
import { useData } from '../data/DataProvider.jsx';
import { useNav } from '../nav/router.jsx';
import Icon from '../nav/Icon.jsx';
import DriverSettings from '../components/DriverSettings.jsx';
import PushSettings from '../components/home/PushSettings.jsx';
import Customize from '../components/home/Customize.jsx';
import SimulatorTab from '../components/SimulatorTab.jsx';

export const MORE_ITEMS = [
  { id: 'folgas', icon: 'calendar', label: 'Dias de trabalho e folgas' },
  { id: 'carro', icon: 'car', label: 'Meu carro e manutenção' },
  { id: 'avisos', icon: 'bell', label: 'Notificações' },
  { id: 'carrinho', icon: 'palette', label: 'Personalizar carrinho' },
  { id: 'simulador', icon: 'calc', label: 'Simulador' },
  { id: 'conta', icon: 'user', label: 'Conta e sair' },
];

function Account() {
  const { user, logout } = useAuth();
  return (
    <section className="panel">
      <p className="muted small">Você entrou como</p>
      <p>
        <strong>{user?.email}</strong>
      </p>
      <button type="button" className="btn ghost block" onClick={logout}>
        Sair da conta
      </button>
    </section>
  );
}

/** Mais: configurações e ferramentas. Cada item abre numa tela própria (o Voltar volta para a lista). */
export default function More() {
  const { nav, go } = useNav();
  const { driver, goal, goalInputs } = useData();
  const { settings, stats } = driver;
  const item = MORE_ITEMS.find((i) => i.id === nav.item);

  if (!item)
    return (
      <div className="app-screen">
        <ul className="menu-list">
          {MORE_ITEMS.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => go({ tela: 'mais', item: i.id })}>
                <Icon name={i.icon} />
                <span>{i.label}</span>
                <Icon name="right" className="chev" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="app-screen">
      {(item.id === 'folgas' || item.id === 'carro') && (
        <section className="panel">
          <DriverSettings
            open
            settings={settings}
            maintItems={driver.maintItems}
            onSaved={driver.setSettings}
            onItemsChanged={driver.reloadConfig}
          />
        </section>
      )}
      {item.id === 'avisos' && (
        <section className="panel">
          <PushSettings settings={settings} onSettingsSaved={driver.setSettings} hasLaunch={Boolean(stats?.hasLaunch)} />
        </section>
      )}
      {item.id === 'carrinho' && (
        <section className="panel">
          {stats ? (
            <Customize settings={settings} unlocked={stats.unlocked} best={stats.streak.best} nextTier={stats.nextTier} onSaved={driver.setSettings} />
          ) : (
            <div className="tile skeleton" />
          )}
        </section>
      )}
      {item.id === 'simulador' && (goal ? <SimulatorTab inputs={goalInputs} goal={goal} driver={driver} /> : <div className="tile skeleton" />)}
      {item.id === 'conta' && <Account />}
    </div>
  );
}
