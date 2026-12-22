import { useAuth, useWords } from '../hooks/useAuth.jsx';
import { useData } from '../data/DataProvider.jsx';
import { useNav } from '../nav/router.jsx';
import Icon, { IconTile } from '../nav/Icon.jsx';
import { VehicleSettings, WorkDays } from '../components/DriverSettings.jsx';
import PushSettings from '../components/home/PushSettings.jsx';
import Customize from '../components/home/Customize.jsx';
import { ProfessionPicker } from '../components/ProfessionScreen.jsx';
import SimulatorTab from '../components/SimulatorTab.jsx';
import { Skeleton } from '../ui/States.jsx';

export const moreItems = (w) => [
  { id: 'folgas', group: 'Trabalho', icon: 'calendar', label: 'Dias de trabalho e folgas' },
  { id: 'carro', group: 'Trabalho', icon: w.vehicle === 'moto' ? 'moto' : 'car', label: `${w.myVehicle} e manutenção` },
  { id: 'simulador', group: 'Trabalho', icon: 'calc', label: 'Simulador' },
  { id: 'avisos', group: 'App', icon: 'bell', label: 'Notificações' },
  { id: 'carrinho', group: 'App', icon: 'palette', label: `Personalizar ${w.buddy}` },
  { id: 'conta', group: 'App', icon: 'user', label: 'Conta e sair' },
];

function Account() {
  const { user, logout } = useAuth();
  return (
    <>
      <section className="tile stack">
        <h2 className="tile-title">Você trabalha como</h2>
        <ProfessionPicker />
      </section>
      <section className="tile stack">
        <p className="label">Você entrou como</p>
        <strong className="email">{user?.email}</strong>
        <button type="button" className="btn ghost block" onClick={logout}>
          <Icon name="out" size={20} />
          Sair da conta
        </button>
      </section>
    </>
  );
}

/** Mais: configurações e ferramentas. Cada item abre numa tela própria (o Voltar volta para a lista). */
export default function More() {
  const { nav, go } = useNav();
  const { driver, goal, goalInputs } = useData();
  const { settings, stats } = driver;
  const items = moreItems(useWords());
  const item = items.find((i) => i.id === nav.item);

  if (!item)
    return (
      <div className="app-screen">
        {['Trabalho', 'App'].map((group) => (
          <section key={group}>
            <h2 className="group-title">{group}</h2>
            <ul className="menu-list tile">
              {items
                .filter((i) => i.group === group)
                .map((i) => (
                  <li key={i.id}>
                    <button type="button" onClick={() => go({ tela: 'mais', item: i.id })}>
                      <IconTile name={i.icon} />
                      <span>{i.label}</span>
                      <Icon name="right" size={20} className="chev" />
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    );

  return (
    <div className="app-screen">
      {item.id === 'folgas' && <WorkDays settings={settings} onSaved={driver.setSettings} />}
      {item.id === 'carro' && (
        <VehicleSettings settings={settings} maintItems={driver.maintItems} onSaved={driver.setSettings} onItemsChanged={driver.reloadConfig} />
      )}
      {item.id === 'avisos' && <PushSettings hasLaunch={Boolean(stats?.hasLaunch)} onOpenDaysOff={() => go({ tela: 'mais', item: 'folgas' })} />}
      {item.id === 'carrinho' &&
        (stats ? (
          <Customize settings={settings} unlocked={stats.unlocked} best={stats.streak.best} nextTier={stats.nextTier} onSaved={driver.setSettings} />
        ) : (
          <Skeleton rows={2} tall />
        ))}
      {item.id === 'simulador' && (goal ? <SimulatorTab inputs={goalInputs} goal={goal} driver={driver} /> : <Skeleton rows={2} tall />)}
      {item.id === 'conta' && <Account />}
    </div>
  );
}
